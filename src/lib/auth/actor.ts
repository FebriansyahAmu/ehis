// Actor = identitas terverifikasi yang melakukan request (hasil AuthN).
// FLOWS §6: AuthN/RBAC di Route guard; ABAC unit-scope + IDOR di Service via scopeBy(actor).
//
// Lapisan sesi = custom JWT (jose) — lihat lib/auth/jwt.ts. Redis DITUNDA:
//   • permission di-expand dari roles via rbacCache (in-process, pengganti cache Redis perm:{}).
//
// Gate bertahap (BACKEND-AUTH §8): AUTH_ENFORCE=false (default) → request tanpa sesi valid
// jatuh ke DEV actor agar route yang belum dilindungi tetap jalan selama transisi. Set
// AUTH_ENFORCE=true untuk menolak (401) request tanpa sesi. Di production penegakan selalu
// aktif (SG-03, lib/auth/enforce.ts) → DEV actor tak pernah dipakai di production.

import { cookies } from "next/headers";
import { AppError, Errors } from "@/lib/errors/appError";
import { verifyAccessToken, type AccessPayload } from "@/lib/auth/jwt";
import { permissionsForRoles } from "@/lib/auth/rbacCache";
import { periksaSesi } from "@/lib/auth/periksaSesi";
import { hasSuperuserRole } from "@/lib/auth/superuser";
import { readCookie, ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth/cookies";
import { isAuthEnforced } from "@/lib/auth/enforce";
import { authService } from "@/lib/services/authService";

export interface Actor {
  userId: string;
  pegawaiId: string;
  roles: string[];
  /** Permission efektif "resource:action" (union lintas role). */
  permissions: Set<string>;
  /** Unit yang boleh diakses (ABAC). Kosong + bukan global = tak boleh data klinis. */
  unitIds: string[];
  /** Konteks layanan unit kerja {IGD/RawatJalan/RawatInap} — scope modul/worklist/rekam medis. */
  careUnits: string[];
  areaKerja: string[];
  /** true = tak diikat unit (ABAC bypass unit-scope). DARI unitScoped. BUKAN bypass RBAC. */
  isGlobal: boolean;
  /** true = superuser (Admin) → bypass RBAC penuh. Lihat lib/auth/superuser.ts. */
  isSuperuser: boolean;
}

// Sentinel dev actor — hanya dipakai saat penegakan mati (dev, AUTH_ENFORCE≠true) & tak ada sesi.
const DEV_ACTOR: Actor = {
  userId: "00000000-0000-0000-0000-000000000000",
  pegawaiId: "00000000-0000-0000-0000-000000000000",
  roles: ["DEV"],
  permissions: new Set<string>(["*"]),
  unitIds: [],
  careUnits: [],
  areaKerja: [],
  isGlobal: true,
  isSuperuser: true,
};

const enforce = isAuthEnforced;

async function actorFromClaims(claims: AccessPayload): Promise<Actor> {
  const permissions = await permissionsForRoles(claims.roles);
  return {
    userId: claims.sub,
    pegawaiId: claims.pegawaiId,
    roles: claims.roles,
    permissions,
    unitIds: claims.unitIds,
    careUnits: claims.careUnits,
    areaKerja: claims.areaKerja,
    isGlobal: claims.isGlobal,
    isSuperuser: hasSuperuserRole(claims.roles),
  };
}

/** Pilih: actor dari token (bila valid) → else 401 (enforce) → else DEV (transisi). */
async function resolve(token: string | null): Promise<Actor> {
  const claims = token ? await verifyAccessToken(token).catch(() => null) : null;
  const hasil = claims ? await periksaSesi(claims) : "berakhir";
  if (claims && hasil === "berlaku") return actorFromClaims(claims);
  if (enforce()) throw Errors.unauthenticated(undefined, hasil === "berubah" ? { sesiBerubah: true } : undefined);
  return DEV_ACTOR;
}

/** Resolusi actor dari Request (cookie access JWT, atau Authorization: Bearer). */
export async function getActor(req: Request): Promise<Actor> {
  const bearer = req.headers.get("authorization");
  const token =
    readCookie(req, ACCESS_COOKIE) ??
    (bearer?.toLowerCase().startsWith("bearer ") ? bearer.slice(7).trim() : null);
  return resolve(token);
}

export const sesiDitolak = (e: unknown): boolean => e instanceof AppError && e.code === "UNAUTHENTICATED";

export async function sesiMasihBerlaku(req: Request): Promise<boolean> {
  try {
    await getActor(req);
    return true;
  } catch (e) {
    if (sesiDitolak(e)) return false;
    throw e;
  }
}

/** Actor untuk konteks SERVER tanpa Request (Server Component / SSR Service-call). */
export async function getServerActor(): Promise<Actor> {
  const store = await cookies();
  try {
    return await resolve(store.get(ACCESS_COOKIE)?.value ?? null);
  } catch (e) {
    const refresh = store.get(REFRESH_COOKIE)?.value;
    if (!refresh) throw e;
    return actorFromClaims(await authService.claimsDariRefresh(refresh));
  }
}

export const punyaIzin = (actor: Actor, resource: string, action: string): boolean =>
  actor.isSuperuser || actor.permissions.has("*") || actor.permissions.has(`${resource}:${action}`);

/** RBAC assert (FLOWS §6). Lempar FORBIDDEN bila role tak punya izin.
 *  Bypass HANYA untuk superuser (Admin) — BUKAN `isGlobal` (itu ABAC unit-scope, bukan RBAC). */
export function assertCan(actor: Actor, resource: string, action: string): void {
  if (punyaIzin(actor, resource, action)) return;
  throw Errors.forbidden(`Tidak punya izin ${resource}:${action}`);
}
