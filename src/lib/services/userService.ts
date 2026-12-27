import type { Actor } from "@/lib/auth/actor";
import { SUPERUSER_ROLE_KEYS } from "@/lib/auth/superuser";
import { systemClock, type Clock } from "@/lib/core/clock";
import { hashPassword } from "@/lib/crypto/password";
import * as defaultAuthDal from "@/lib/dal/authDal";
import * as defaultPegawaiDal from "@/lib/dal/pegawaiDal";
import * as defaultUserDal from "@/lib/dal/userDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import { halanganAkun, halanganBeriPeran, halanganPeranStatus, type PelakuAkun } from "@/lib/pengguna/akun";
import { peranAdministrator } from "@/lib/pengguna/peran";
import { galatSandi } from "@/lib/pengguna/sandi";
import {
  StatusAkun, type CreateUserInput, type ListUsersQuery, type RingkasanAkunDTO, type UpdateUserInput, type UserListItemDTO,
} from "@/lib/schemas/user";

interface Deps {
  dal?: typeof defaultUserDal;
  pegawaiDal?: typeof defaultPegawaiDal;
  authDal?: typeof defaultAuthDal;
  clock?: Clock;
}

const peranDari = ({ roles }: Pick<defaultUserDal.AkunEntity, "roles">): string[] => roles.map(({ role }) => role.key);

const samaIsi = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((nilai) => b.includes(nilai));

const kembar = (medan: "username" | "pegawaiId", pesan: string) => Errors.conflict(pesan, { fields: { [medan]: pesan } });

function tolakBila(halangan: string | null): void {
  if (halangan) throw Errors.forbidden(halangan);
}

function periksaSandi(sandi: string, username: string): void {
  const galat = galatSandi(sandi, username);
  if (galat) throw Errors.validation(galat, { fields: { password: galat } });
}

export function makeUserService({
  dal = defaultUserDal, pegawaiDal = defaultPegawaiDal, authDal = defaultAuthDal, clock = systemClock,
}: Deps = {}) {
  function keDTO(akun: defaultUserDal.AkunEntity): UserListItemDTO {
    const { namaLengkap, gelarDepan, gelarBelakang, email, nip, profesi, spesialistik, unitKerja } = akun.pegawai;
    const terkunci = akun.lockedUntil && akun.lockedUntil > clock.now() ? akun.lockedUntil : null;
    return {
      id: akun.id,
      username: akun.username,
      pegawaiId: akun.pegawaiId,
      namaTampil: `${gelarDepan ? `${gelarDepan} ` : ""}${namaLengkap}${gelarBelakang ? `, ${gelarBelakang}` : ""}`,
      email,
      nip,
      profesi,
      spesialistik,
      unitKerja,
      roles: peranDari(akun),
      status: akun.status,
      terkunciSampai: terkunci?.toISOString() ?? null,
      lastLoginAt: akun.lastLoginAt?.toISOString() ?? null,
      createdAt: akun.createdAt.toISOString(),
    };
  }

  async function pelakuTerkini(actor: Actor, tx: Tx): Promise<PelakuAkun> {
    if (actor.permissions.has("*")) return actor;
    await dal.kunciPemilikPeran(SUPERUSER_ROLE_KEYS, tx);
    const akun = await dal.findById(actor.userId, tx);
    if (akun?.status !== "Active") throw Errors.forbidden("Akun Anda sudah tidak aktif");
    return { userId: akun.id, isSuperuser: peranAdministrator(peranDari(akun)) };
  }

  async function idPeran(roles: readonly string[], tx: Tx): Promise<string[]> {
    const diminta = [...new Set(roles)];
    const ada = await dal.findRolesByKeys(diminta, tx);
    const hilang = diminta.filter((kunci) => !ada.some(({ key }) => key === kunci));
    if (hilang.length > 0) throw Errors.validation(`Peran tidak dikenal: ${hilang.join(", ")}`);
    return ada.map(({ id }) => id);
  }

  async function pastikanUsernameBebas(username: string, tx: Tx, pemilikId?: string): Promise<void> {
    const pemakai = await dal.findByUsername(username, tx);
    if (pemakai && pemakai.id !== pemilikId) throw kembar("username", `Username "${username}" sudah dipakai akun lain`);
  }

  async function terbaru(id: string, tx: Tx): Promise<defaultUserDal.AkunEntity> {
    const akun = await dal.findById(id, tx);
    if (!akun) throw Errors.notFound("Akun tidak ditemukan");
    return akun;
  }

  async function createUser({ pegawaiId, username, password, roles }: CreateUserInput, actor: Actor): Promise<UserListItemDTO> {
    periksaSandi(password, username);
    const passwordHash = hashPassword(password);
    const dibuat = await tolakKembar(
      transaction(async (tx) => {
        tolakBila(halanganBeriPeran(await pelakuTerkini(actor, tx), roles));
        const pegawai = await pegawaiDal.findById(pegawaiId, tx);
        if (!pegawai) throw Errors.notFound("Pegawai tidak ditemukan");
        if (!pegawai.isActive) throw Errors.forbiddenState("Pegawai ini sudah tidak aktif");
        if (await dal.findByPegawaiId(pegawaiId, tx)) throw kembar("pegawaiId", "Pegawai ini sudah punya akun");
        await pastikanUsernameBebas(username, tx);
        return dal.create({ pegawaiId, username, passwordHash, roleIds: await idPeran(roles, tx) }, tx);
      }),
      "Username atau pegawai ini baru saja dipakai akun lain",
    );
    return keDTO(dibuat);
  }

  async function updateUser(id: string, { username, password, roles, status }: UpdateUserInput, actor: Actor): Promise<UserListItemDTO> {
    const passwordHash = password === undefined ? undefined : hashPassword(password);
    const diubah = await tolakKembar(
      transaction(async (tx) => {
        const pelaku = await pelakuTerkini(actor, tx);
        const lama = await terbaru(id, tx);
        const sasaran = { id, roles: peranDari(lama) };
        const gantiPeran = roles !== undefined && !samaIsi([...new Set(roles)], sasaran.roles);
        const gantiStatus = status !== undefined && status !== lama.status;

        tolakBila(gantiPeran || gantiStatus ? halanganPeranStatus(pelaku, sasaran) : halanganAkun(pelaku, sasaran));
        if (gantiPeran) tolakBila(halanganBeriPeran(pelaku, roles));
        if (password !== undefined) periksaSandi(password, username ?? lama.username);
        if (username !== undefined && username !== lama.username) await pastikanUsernameBebas(username, tx, id);

        if (gantiPeran) await dal.replaceRoles(id, await idPeran(roles, tx), tx);
        await dal.ubah(id, { username, status, passwordHash }, tx);
        if (passwordHash || (gantiStatus && status !== "Active")) {
          await authDal.bumpTokenVersion(id, tx);
          await authDal.revokeAllUserRefresh(id, clock.now(), tx);
        }
        return terbaru(id, tx);
      }),
      "Username ini baru saja dipakai akun lain",
    );
    return keDTO(diubah);
  }

  async function listUsers(query: ListUsersQuery): Promise<{ items: UserListItemDTO[]; cursor: string | null }> {
    const { items, nextCursor } = await dal.list(query);
    return { items: items.map(keDTO), cursor: nextCursor };
  }

  async function ringkasan(): Promise<RingkasanAkunDTO> {
    const [perStatus, administrator, belumBerakun] = await Promise.all([
      dal.hitungStatus(),
      dal.hitungPeranAktif(SUPERUSER_ROLE_KEYS),
      pegawaiDal.hitungTanpaAkun(),
    ]);
    const jumlah = (status: StatusAkun) => perStatus.find((baris) => baris.status === status)?.jumlah ?? 0;
    return {
      status: { Active: jumlah("Active"), Suspended: jumlah("Suspended"), Locked: jumlah("Locked") },
      administrator,
      belumBerakun,
    };
  }

  return { createUser, updateUser, listUsers, ringkasan };
}

export const userService = makeUserService();
