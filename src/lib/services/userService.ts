import type { Actor } from "@/lib/auth/actor";
import { SUPERUSER_ROLE_KEYS } from "@/lib/auth/superuser";
import { systemClock } from "@/lib/core/clock";
import { hashPassword } from "@/lib/crypto/password";
import * as defaultPegawaiDal from "@/lib/dal/pegawaiDal";
import * as defaultRiwayatDal from "@/lib/dal/pengguna/riwayatAkunDal";
import * as defaultUserDal from "@/lib/dal/userDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import { halanganAkun, halanganBeriPeran, halanganPeranStatus } from "@/lib/pengguna/akun";
import { JenisRiwayat, perubahanAkun } from "@/lib/pengguna/riwayat";
import { galatSandi } from "@/lib/pengguna/sandi";
import type { ListRiwayatAkunQuery, RiwayatAkunDTO } from "@/lib/schemas/pengguna/riwayatAkun";
import {
  StatusAkun, type CreateUserInput, type ListUsersQuery, type RingkasanAkunDTO, type UpdateUserInput, type UserListItemDTO,
} from "@/lib/schemas/user";
import { namaTampilPegawai } from "@/lib/services/actorName";
import { makePengubahAkun, peranDari, tolakBila, type DepsPengubah } from "@/lib/services/pengguna/pengubahAkun";

interface Deps extends DepsPengubah {
  pegawaiDal?: typeof defaultPegawaiDal;
}

const kembar = (medan: "username" | "pegawaiId", pesan: string) => Errors.conflict(pesan, { fields: { [medan]: pesan } });

function periksaSandi(sandi: string, username: string): void {
  const galat = galatSandi(sandi, username);
  if (galat) throw Errors.validation(galat, { fields: { password: galat } });
}

const keRiwayatDTO = ({ id, jenis, sebelum, sesudah, alasan, olehNama, dicatatAt }: defaultRiwayatDal.RiwayatAkunEntity): RiwayatAkunDTO => ({
  id, jenis: JenisRiwayat.parse(jenis), sebelum, sesudah, alasan, olehNama, waktu: dicatatAt.toISOString(),
});

export function makeUserService(deps: Deps = {}) {
  const { dal = defaultUserDal, pegawaiDal = defaultPegawaiDal, riwayatDal = defaultRiwayatDal, clock = systemClock } = deps;
  const { pelakuTerkini, catat } = makePengubahAkun(deps);

  function keDTO(akun: defaultUserDal.AkunEntity): UserListItemDTO {
    const { email, nip, profesi, spesialistik, unitKerja, penugasanRuangan } = akun.pegawai;
    const terkunci = akun.lockedUntil && akun.lockedUntil > clock.now() ? akun.lockedUntil : null;
    return {
      id: akun.id,
      username: akun.username,
      pegawaiId: akun.pegawaiId,
      namaTampil: namaTampilPegawai(akun.pegawai),
      email,
      nip,
      profesi,
      spesialistik,
      unitKerja,
      jenisRuangan: [...new Set(penugasanRuangan.map(({ location }) => location.locationType))],
      roles: peranDari(akun),
      status: akun.status,
      terkunciSampai: terkunci?.toISOString() ?? null,
      lastLoginAt: akun.lastLoginAt?.toISOString() ?? null,
      createdAt: akun.createdAt.toISOString(),
    };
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
        const pelaku = await pelakuTerkini(actor, tx);
        tolakBila(halanganBeriPeran(pelaku, roles));
        const pegawai = await pegawaiDal.findById(pegawaiId, tx);
        if (!pegawai) throw Errors.notFound("Pegawai tidak ditemukan");
        if (!pegawai.isActive) throw Errors.forbiddenState("Pegawai ini sudah tidak aktif");
        if (await dal.findByPegawaiId(pegawaiId, tx)) throw kembar("pegawaiId", "Pegawai ini sudah punya akun");
        await pastikanUsernameBebas(username, tx);
        const akun = await dal.create({ pegawaiId, username, passwordHash, roleIds: await idPeran(roles, tx) }, tx);
        await catat(akun.id, [{ jenis: "dibuat", sebelum: [], sesudah: peranDari(akun) }], pelaku, tx);
        return akun;
      }),
      "Username atau pegawai ini baru saja dipakai akun lain",
    );
    return keDTO(dibuat);
  }

  async function updateUser(id: string, input: UpdateUserInput, actor: Actor): Promise<UserListItemDTO> {
    const { username, password, status } = input;
    const roles = input.roles && [...new Set(input.roles)];
    const passwordHash = password === undefined ? undefined : hashPassword(password);
    const diubah = await tolakKembar(
      transaction(async (tx) => {
        const pelaku = await pelakuTerkini(actor, tx);
        const lama = await terbaru(id, tx);
        const sasaran = { id, roles: peranDari(lama) };
        const perubahan = perubahanAkun({ ...lama, roles: sasaran.roles }, { ...input, roles });
        const berubah = new Set(perubahan.map(({ jenis }) => jenis));

        tolakBila(berubah.has("peran") || berubah.has("status") ? halanganPeranStatus(pelaku, sasaran) : halanganAkun(pelaku, sasaran));
        if (perubahan.length === 0) return lama;
        if (berubah.has("status") && status === "Active" && !lama.pegawai.isActive) {
          throw Errors.forbiddenState("Pegawai ini sudah tidak aktif, jadi akunnya tidak bisa diaktifkan");
        }
        if (password !== undefined) periksaSandi(password, username ?? lama.username);
        if (username !== undefined && berubah.has("username")) await pastikanUsernameBebas(username, tx, id);
        if (roles && berubah.has("peran")) {
          tolakBila(halanganBeriPeran(pelaku, roles));
          await dal.replaceRoles(id, await idPeran(roles, tx), tx);
        }
        await dal.ubah(id, { username, status, passwordHash }, tx);
        await catat(id, perubahan, pelaku, tx);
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

  async function listRiwayat(akunId: string, query: ListRiwayatAkunQuery): Promise<{ items: RiwayatAkunDTO[]; cursor: string | null }> {
    const { items, nextCursor } = await riwayatDal.list({ akunId, ...query });
    return { items: items.map(keRiwayatDTO), cursor: nextCursor };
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

  return { createUser, updateUser, listUsers, listRiwayat, ringkasan };
}

export const userService = makeUserService();
