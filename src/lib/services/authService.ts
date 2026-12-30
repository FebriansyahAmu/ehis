// authService — autentikasi & sesi runtime (login/refresh/logout/revoke/changePassword).
// Acuan: docs/BACKEND-AUTH.md §3/§4.3. Tak impor prisma langsung (pakai `transaction` + DAL).
// Lapisan sesi = custom JWT (jose). Redis DITUNDA → rate-limit Redis & blocklist jti belum;
// lockout pakai DB (failedLoginCount/lockedUntil).

import { randomUUID } from "node:crypto";
import { transaction } from "@/lib/db/prisma";
import * as defaultAuthDal from "@/lib/dal/authDal";
import { verifyPassword, hashPassword } from "@/lib/crypto/password";
import { periksaSandi } from "@/lib/services/auth/periksaSandi";
import { issueAccessToken, type AccessPayload } from "@/lib/auth/jwt";
import { generateRefreshToken, hashRefreshToken, refreshExpiry } from "@/lib/auth/tokens";
import { permissionsForRoles } from "@/lib/auth/rbacCache";
import { hasSuperuserRole } from "@/lib/auth/superuser";
import { areaKerjaDariUnitKerja, careUnitsFromUnitKerja } from "@/lib/auth/careUnit";
import { Errors } from "@/lib/errors/appError";
import type { LoginInput, ChangePasswordInput, SessionDTO } from "@/lib/schemas/auth";
import type { AuthUserEntity } from "@/lib/dal/authDal";

const JEDA_ROTASI_MS = 30_000;

export interface SessionContext {
  ip?: string | null;
  userAgent?: string | null;
}

interface TokenSesi {
  accessToken: string;
  accessExpiresAt: Date;
  refreshToken: string;
  refreshExpiresAt: Date;
}

export interface AuthResult extends TokenSesi {
  session: SessionDTO;
}

type AuthDal = typeof defaultAuthDal;
type RefreshRow = NonNullable<Awaited<ReturnType<AuthDal["findRefreshByHash"]>>>;

export function makeAuthService(deps: { dal?: AuthDal; clock?: () => Date } = {}) {
  const dal = deps.dal ?? defaultAuthDal;
  const now = deps.clock ?? (() => new Date());

  function namaTampil(p: { gelarDepan: string | null; namaLengkap: string; gelarBelakang: string | null }): string {
    const depan = p.gelarDepan ? `${p.gelarDepan} ` : "";
    const belakang = p.gelarBelakang ? `, ${p.gelarBelakang}` : "";
    return `${depan}${p.namaLengkap}${belakang}`;
  }

  /** Reduksi roles aktif + unit-scope → bahan claim/sesi. */
  function authzOf(u: AuthUserEntity) {
    const activeRoles = u.roles.map((r) => r.role).filter((r) => r.isActive);
    const roleKeys = activeRoles.map((r) => r.key);
    const isGlobal = activeRoles.some((r) => r.unitScoped === false);
    const unitIds = u.unitScopes.map((s) => s.unitId);
    const careUnits = careUnitsFromUnitKerja(u.pegawai.unitKerja); // ABAC: dari Pegawai.unitKerja
    return { roleKeys, isGlobal, unitIds, careUnits, areaKerja: areaKerjaDariUnitKerja(u.pegawai.unitKerja) };
  }

  function claimsOf(u: AuthUserEntity): AccessPayload {
    const { roleKeys, ...hak } = authzOf(u);
    return { sub: u.id, pegawaiId: u.pegawaiId, roles: roleKeys, ...hak, tokenVersion: u.tokenVersion };
  }

  async function buildSession(u: AuthUserEntity): Promise<SessionDTO> {
    const { roleKeys, isGlobal, unitIds, careUnits } = authzOf(u);
    const perms = await permissionsForRoles(roleKeys);
    return {
      userId: u.id,
      pegawaiId: u.pegawaiId,
      username: u.username,
      namaTampil: namaTampil(u.pegawai),
      profesi: u.pegawai.profesi,
      roles: roleKeys,
      isGlobal,
      isSuperuser: hasSuperuserRole(roleKeys),
      unitIds,
      careUnits,
      permissions: [...perms],
      mustChangePassword: u.mustChangePassword,
    };
  }

  async function issueSession(
    u: AuthUserEntity,
    ctx: SessionContext,
    tx: Parameters<Parameters<typeof transaction>[0]>[0],
    at: Date,
    familyId: string,
  ): Promise<{ refreshId: string; token: TokenSesi }> {
    const { token: accessToken, expiresAt: accessExpiresAt } = await issueAccessToken(claimsOf(u), at);
    const refreshToken = generateRefreshToken();
    const refreshExpiresAt = refreshExpiry(at);
    const { id } = await dal.createRefresh(
      {
        userId: u.id,
        tokenHash: hashRefreshToken(refreshToken),
        familyId,
        expiresAt: refreshExpiresAt,
        ip: ctx.ip ?? null,
        userAgent: ctx.userAgent ?? null,
      },
      tx,
    );
    return { refreshId: id, token: { accessToken, accessExpiresAt, refreshToken, refreshExpiresAt } };
  }

  // ── Login ──────────────────────────────────────────────────────────────────
  async function login(input: LoginInput, ctx: SessionContext = {}): Promise<AuthResult> {
    const at = now();
    const u = await dal.findByUsername(input.username);
    // Pesan generik (anti user-enumeration). verifyPassword tetap dijalankan? user null → tolak.
    if (!u) throw Errors.unauthenticated("Username atau password salah");
    const hasil = await periksaSandi(u, input.password, at, dal);
    if (hasil === "terkunci") throw Errors.unauthenticated("Akun terkunci sementara karena percobaan gagal. Coba lagi nanti.");
    if (hasil === "nonaktif") throw Errors.forbidden("Akun tidak aktif. Hubungi administrator.");
    if (hasil === "salah") throw Errors.unauthenticated("Username atau password salah");

    const { terkini, token } = await transaction(async (tx) => {
      await dal.resetFailedLogin(u.id, ctx.ip ?? null, at, tx);
      const terkini = await dal.findAuthById(u.id, tx);
      if (terkini?.status !== "Active" || terkini.passwordHash !== u.passwordHash) {
        throw Errors.unauthenticated("Username atau password salah");
      }
      return { terkini, ...(await issueSession(terkini, ctx, tx, at, randomUUID())) };
    });
    return { session: await buildSession(terkini), ...token };
  }

  const baruDiganti = (row: RefreshRow, at: Date): boolean =>
    row.revokedAt !== null && row.replacedById !== null && at.getTime() - row.revokedAt.getTime() < JEDA_ROTASI_MS;

  // ── Refresh (rotating + reuse detection) ─────────────────────────────────────
  async function refresh(refreshToken: string, ctx: SessionContext = {}): Promise<AuthResult> {
    const at = now();
    const row = await dal.findRefreshByHash(hashRefreshToken(refreshToken));
    if (!row) throw Errors.unauthenticated("Sesi tidak valid");
    if (baruDiganti(row, at)) throw Errors.conflict("Sesi baru saja disegarkan");

    // Reuse detection: token sudah-revoked dipakai lagi → indikasi pencurian.
    if (row.revokedAt) {
      await transaction(async (tx) => {
        if (!(await dal.keluargaAktif(row.familyId, tx))) return;
        await dal.bumpTokenVersion(row.userId, tx);
        await dal.revokeFamily(row.familyId, at, tx);
      });
      throw Errors.unauthenticated("Sesi dicabut. Silakan masuk kembali.");
    }
    if (row.expiresAt <= at) throw Errors.unauthenticated("Sesi kedaluwarsa. Silakan masuk kembali.");

    const { u, token } = await transaction(async (tx) => {
      await dal.tahanAkun(row.userId, tx);
      const u = await dal.findAuthById(row.userId, tx);
      if (u?.status !== "Active") throw Errors.unauthenticated("Akun tidak aktif");
      const { refreshId, token } = await issueSession(u, ctx, tx, at, row.familyId);
      if (!(await dal.gantiRefresh(row.id, refreshId, at, tx))) throw Errors.conflict("Sesi baru saja disegarkan");
      return { u, token };
    });
    return { session: await buildSession(u), ...token };
  }

  async function penerusAktif(row: RefreshRow, at: Date): Promise<RefreshRow | null> {
    if (row.revokedAt === null) return row;
    if (!row.replacedById || !baruDiganti(row, at)) return null;
    const penerus = await dal.findRefreshById(row.replacedById);
    return penerus?.revokedAt === null ? penerus : null;
  }

  async function claimsDariRefresh(refreshToken: string): Promise<AccessPayload> {
    const at = now();
    const row = await dal.findRefreshByHash(hashRefreshToken(refreshToken));
    const aktif = row && row.expiresAt > at ? await penerusAktif(row, at) : null;
    const u = aktif ? await dal.findAuthById(aktif.userId) : null;
    if (u?.status !== "Active") throw Errors.unauthenticated("Sesi tidak valid");
    return claimsOf(u);
  }

  // ── Logout (1 device) ────────────────────────────────────────────────────────
  async function logout(refreshToken: string | null): Promise<void> {
    if (!refreshToken) return;
    const row = await dal.findRefreshByHash(hashRefreshToken(refreshToken));
    if (row && !row.revokedAt) await dal.revokeRefresh(row.id, now());
  }

  // ── Revoke semua sesi (pecat / ganti password / breach) ────────────────────---
  async function revokeAllSessions(userId: string): Promise<void> {
    const at = now();
    await transaction(async (tx) => {
      await dal.bumpTokenVersion(userId, tx);
      await dal.revokeAllUserRefresh(userId, at, tx);
    });
  }

  // ── Ganti password (paksa re-login semua sesi) ───────────────────────────────
  async function changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const u = await dal.findAuthById(userId);
    if (!u) throw Errors.notFound("Akun tidak ditemukan");
    if (!verifyPassword(input.passwordLama, u.passwordHash)) {
      throw Errors.validation("Password lama salah");
    }
    const at = now();
    await transaction(async (tx) => {
      await dal.updatePassword(userId, hashPassword(input.passwordBaru), tx);
      await dal.bumpTokenVersion(userId, tx);
      await dal.revokeAllUserRefresh(userId, at, tx);
    });
  }

  /** Bangun sesi dari userId (GET /auth/me). */
  async function getSession(userId: string): Promise<SessionDTO> {
    const u = await dal.findAuthById(userId);
    if (!u) throw Errors.unauthenticated("Sesi tidak valid");
    return buildSession(u);
  }

  return { login, refresh, claimsDariRefresh, logout, revokeAllSessions, changePassword, getSession };
}

export const authService = makeAuthService();
