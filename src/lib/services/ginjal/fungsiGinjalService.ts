import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultDal from "@/lib/dal/ginjal/fungsiGinjalDal";
import * as observationDal from "@/lib/dal/observationDal";
import { Errors } from "@/lib/errors/appError";
import { bacaKreatinin, nilaiFungsiGinjal, type Kreatinin } from "@/lib/ginjal/fungsiGinjal";
import { usiaTahun } from "@/lib/pasien/usia";
import type { FungsiGinjalPasienDTO } from "@/lib/schemas/ginjal/fungsiGinjal";
import { rsDayKey } from "@/lib/time/rsTime";

interface SubjekGinjal {
  kunjunganId: string;
  patientId: string;
  tanggalLahir: Date | null;
  gender: string;
}

export function makeFungsiGinjalService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  async function riwayatKreatinin(patientId: string): Promise<Kreatinin[]> {
    return (await dal.listKreatinin(patientId)).flatMap(({ nilai, satuan, result: { validatedAt } }) =>
      nilai?.trim() && validatedAt ? [bacaKreatinin(nilai, satuan, validatedAt.toISOString())] : []);
  }

  async function muat({ kunjunganId, patientId, tanggalLahir, gender }: SubjekGinjal): Promise<FungsiGinjalPasienDTO> {
    const [riwayat, berat, tinggi] = await Promise.all([
      riwayatKreatinin(patientId), observationDal.beratTerakhir(kunjunganId), observationDal.tinggiTerakhir(kunjunganId),
    ]);
    const kini = clock.now();
    const kg = berat?.beratBadan ?? null;
    const cm = tinggi?.tinggiBadan ?? null;
    return {
      berat: berat && kg ? { kg, pada: berat.waktuObservasi.toISOString() } : null,
      tinggi: tinggi && cm ? { cm, pada: tinggi.waktuObservasi.toISOString() } : null,
      ginjal: nilaiFungsiGinjal(riwayat, { usia: usiaTahun(tanggalLahir?.toISOString(), rsDayKey(kini)), gender, kg, cm }, kini),
    };
  }

  async function untukKunjungan(kunjunganId: string): Promise<FungsiGinjalPasienDTO> {
    const pasien = await dal.findPasien(kunjunganId);
    if (!pasien) throw Errors.notFound("Kunjungan tidak ditemukan");
    return muat({ kunjunganId, ...pasien });
  }

  return { riwayatKreatinin, muat, untukKunjungan };
}

export const fungsiGinjalService = makeFungsiGinjalService();
