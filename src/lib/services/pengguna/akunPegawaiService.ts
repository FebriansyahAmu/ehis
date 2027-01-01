import type { Actor } from "@/lib/auth/actor";
import * as defaultUserDal from "@/lib/dal/userDal";
import type { Tx } from "@/lib/db/prisma";
import { halanganPeranStatus } from "@/lib/pengguna/akun";
import { samaIsi, type PerubahanAkun } from "@/lib/pengguna/riwayat";
import { pisahUnitKerja } from "@/lib/pengguna/unitKerja";
import { makePengubahAkun, peranDari, tolakBila, type DepsPengubah } from "@/lib/services/pengguna/pengubahAkun";

export interface PerubahanPegawai {
  pegawaiId: string;
  unitLama: string | null;
  unitBaru: string | null;
  alasanBerhenti: string | null;
}

export interface PerubahanPenugasan {
  pegawaiId: string;
  sebelum: string[];
  sesudah: string[];
}

export function makeAkunPegawaiService(deps: DepsPengubah = {}) {
  const { dal = defaultUserDal } = deps;
  const { pelakuTerkini, catat } = makePengubahAkun(deps);

  async function akunMilik(pegawaiId: string, tx: Tx) {
    const milik = await dal.findByPegawaiId(pegawaiId, tx);
    return milik && dal.findById(milik.id, tx);
  }

  async function catatPenugasan({ pegawaiId, ...ruangan }: PerubahanPenugasan, actor: Actor, tx: Tx): Promise<void> {
    const pelaku = await pelakuTerkini(actor, tx);
    const akun = await akunMilik(pegawaiId, tx);
    if (akun) await catat(akun.id, [{ jenis: "penugasan", ...ruangan }], pelaku, tx);
  }

  async function selaraskan({ pegawaiId, unitLama, unitBaru, alasanBerhenti }: PerubahanPegawai, actor: Actor, tx: Tx): Promise<void> {
    const sebelum = pisahUnitKerja(unitLama);
    const sesudah = pisahUnitKerja(unitBaru);
    const gantiUnit = !samaIsi(sebelum, sesudah);
    if (!gantiUnit && !alasanBerhenti) return;

    const pelaku = await pelakuTerkini(actor, tx);
    const akun = await akunMilik(pegawaiId, tx);
    if (!akun) return;

    const perubahan: PerubahanAkun[] = [];
    if (gantiUnit) perubahan.push({ jenis: "unit_kerja", sebelum, sesudah });
    if (alasanBerhenti && akun.status !== "Locked") {
      tolakBila(halanganPeranStatus(pelaku, { id: akun.id, roles: peranDari(akun) }));
      await dal.ubah(akun.id, { status: "Locked" }, tx);
      perubahan.push({ jenis: "status", sebelum: [akun.status], sesudah: ["Locked"], alasan: alasanBerhenti });
    }
    await catat(akun.id, perubahan, pelaku, tx);
  }

  return { selaraskan, catatPenugasan };
}

export const akunPegawaiService = makeAkunPegawaiService();
