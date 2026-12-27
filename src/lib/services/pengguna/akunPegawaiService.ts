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

export function makeAkunPegawaiService(deps: DepsPengubah = {}) {
  const { dal = defaultUserDal } = deps;
  const { pelakuTerkini, catat } = makePengubahAkun(deps);

  async function selaraskan({ pegawaiId, unitLama, unitBaru, alasanBerhenti }: PerubahanPegawai, actor: Actor, tx: Tx): Promise<void> {
    const sebelum = pisahUnitKerja(unitLama);
    const sesudah = pisahUnitKerja(unitBaru);
    const gantiUnit = !samaIsi(sebelum, sesudah);
    if (!gantiUnit && !alasanBerhenti) return;

    const pelaku = await pelakuTerkini(actor, tx);
    const milik = await dal.findByPegawaiId(pegawaiId, tx);
    const akun = milik && (await dal.findById(milik.id, tx));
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

  return { selaraskan };
}

export const akunPegawaiService = makeAkunPegawaiService();
