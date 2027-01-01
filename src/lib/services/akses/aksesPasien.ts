import { hakAkses, type Akses, type FaktaAkses, type KunjunganDiakses } from "@/lib/akses/hakAkses";
import type { Actor } from "@/lib/auth/actor";
import { canAccessUnit, isAncillaryActor, unitScopeBypassed } from "@/lib/auth/careUnit";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultDal from "@/lib/dal/akses/aksesPasienDal";
import type { Tx } from "@/lib/db/prisma";

export interface KunjunganTerjaga extends KunjunganDiakses {
  id: string;
  patientId: string;
  dpjpId: string | null;
  status: string;
}

interface Ketergantungan {
  dal?: Pick<typeof defaultDal, "muatFakta">;
  clock?: Clock;
}

const BEBAS: Akses = { bebas: true, dalamUnit: true, menegakkan: false, dirawat: true, hak: null };

const keFakta = (b: defaultDal.BarisFakta): FaktaAkses => ({
  profesi: b.profesi,
  dpjp: b.dpjp,
  rawatBersama: b.rawat_bersama,
  memberiInstruksi: b.memberi_instruksi,
  pindah: b.pindah.map(({ selesaiAt, ...kelas }) => ({ ...kelas, selesaiAt: selesaiAt ? new Date(selesaiAt) : null })),
  areaLanjutan: b.area_lanjutan,
  areaKunjunganLain: b.area_lain,
  daruratSampai: b.darurat_sampai,
});

export const aksesDibatasi = (actor: Actor): boolean => !unitScopeBypassed(actor) && !isAncillaryActor(actor);

export function makePeriksaAkses({ dal = defaultDal, clock = systemClock }: Ketergantungan = {}) {
  return async function periksaAkses(actor: Actor, kunjungan: KunjunganTerjaga, tx?: Tx): Promise<Akses> {
    if (!aksesDibatasi(actor)) return BEBAS;
    const dalamUnit = canAccessUnit(actor, kunjungan.unit);
    if (actor.areaKerja.includes(kunjungan.areaRawat)) {
      return { bebas: false, dalamUnit, menegakkan: false, dirawat: true, hak: { jalur: "area", tulis: true, sampai: null } };
    }
    const { id, patientId, dpjpId } = kunjungan;
    const baris = await dal.muatFakta({ userId: actor.userId, pegawaiId: actor.pegawaiId, kunjunganId: id, patientId, dpjpId }, tx);
    return {
      bebas: false,
      dalamUnit,
      menegakkan: baris.mode === "tegakkan",
      dirawat: kunjungan.status === "InService" || baris.memegang_bed,
      hak: hakAkses(actor, kunjungan, keFakta(baris), clock.now()),
    };
  };
}

export const periksaAkses = makePeriksaAkses();
