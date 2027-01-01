import type { Actor } from "@/lib/auth/actor";
import { SUPERUSER_ROLE_KEYS } from "@/lib/auth/superuser";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultAuthDal from "@/lib/dal/authDal";
import * as defaultRiwayatDal from "@/lib/dal/pengguna/riwayatAkunDal";
import * as defaultUserDal from "@/lib/dal/userDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { PelakuAkun } from "@/lib/pengguna/akun";
import { peranAdministrator } from "@/lib/pengguna/peran";
import type { JenisRiwayat, PerubahanAkun } from "@/lib/pengguna/riwayat";
import { namaTampilPegawai } from "@/lib/services/actorName";

export interface DepsPengubah {
  dal?: typeof defaultUserDal;
  authDal?: typeof defaultAuthDal;
  riwayatDal?: typeof defaultRiwayatDal;
  clock?: Clock;
}

export interface PelakuBernama extends PelakuAkun {
  nama: string;
}

export const peranDari = ({ roles }: Pick<defaultUserDal.AkunEntity, "roles">): string[] => roles.map(({ role }) => role.key);

export function tolakBila(halangan: string | null): void {
  if (halangan) throw Errors.forbidden(halangan);
}

const mengakhiriSesi = ({ jenis, sesudah }: PerubahanAkun): boolean =>
  jenis === "kata_sandi" || (jenis === "status" && !sesudah.includes("Active"));

const MENGUBAH_HAK: readonly JenisRiwayat[] = ["peran", "unit_kerja", "penugasan"];
const mengubahHak = ({ jenis }: PerubahanAkun): boolean => MENGUBAH_HAK.includes(jenis);

export function makePengubahAkun({
  dal = defaultUserDal, authDal = defaultAuthDal, riwayatDal = defaultRiwayatDal, clock = systemClock,
}: DepsPengubah = {}) {
  async function pelakuTerkini(actor: Actor, tx: Tx): Promise<PelakuBernama> {
    if (actor.permissions.has("*")) return { userId: actor.userId, isSuperuser: actor.isSuperuser, nama: "Mode pengembangan" };
    await dal.kunciPemilikPeran(SUPERUSER_ROLE_KEYS, tx);
    const akun = await dal.findById(actor.userId, tx);
    if (akun?.status !== "Active") throw Errors.forbidden("Akun Anda sudah tidak aktif");
    return { userId: akun.id, isSuperuser: peranAdministrator(peranDari(akun)), nama: namaTampilPegawai(akun.pegawai) };
  }

  async function catat(akunId: string, perubahan: readonly PerubahanAkun[], pelaku: PelakuBernama, tx: Tx): Promise<void> {
    if (perubahan.length === 0) return;
    const kini = clock.now();
    await riwayatDal.catat(akunId, perubahan, { olehId: pelaku.userId, olehNama: pelaku.nama, dicatatAt: kini }, tx);
    const akhiri = perubahan.some(mengakhiriSesi);
    if (akhiri || perubahan.some(mengubahHak)) await authDal.bumpTokenVersion(akunId, tx);
    if (akhiri) await authDal.revokeAllUserRefresh(akunId, kini, tx);
  }

  return { pelakuTerkini, catat };
}
