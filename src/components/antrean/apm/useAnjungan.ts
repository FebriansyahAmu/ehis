import { useReducer } from "react";
import {
  ambilNomorPasienBaru,
  ambilNomorPasienLama,
  cariBooking,
  checkinBooking,
  getJadwalAnjungan,
  getKesiapanAnjungan,
  periksaPasien,
} from "@/lib/api/antrean/anjungan";
import type { IdentitasPasienInput } from "@/lib/schemas/antrean/anjungan";
import type { CaraBayar } from "@/lib/schemas/antrean/nilai";
import { AWAL, bukaPasien, bukaTiket, reducer, terbit, type Aksi } from "./apmState";
import { berkode } from "@/lib/api/galat";
import { galatDari, usePermintaan } from "./usePermintaan";

export function useAnjungan() {
  const [s, terapkan] = useReducer(reducer, AWAL);
  const { kirim, minta } = usePermintaan<Aksi>(terapkan);

  const bukaPasienBaru = () =>
    minta(async (signal) => ({ type: "ke", layar: "baru", ubah: { kesiapan: await getKesiapanAnjungan(signal) } }));

  const cariPasien = (identitas: IdentitasPasienInput) =>
    minta(async (signal) => {
      const [pasien, jadwal] = await Promise.all([periksaPasien(identitas, signal), getJadwalAnjungan(signal)]);
      return bukaPasien(s, identitas, pasien, jadwal);
    });

  const ambilNomorBaru = (permintaanId: string, caraBayar: CaraBayar, prioritas: boolean) =>
    minta(async (signal) => terbit(await ambilNomorPasienBaru({ permintaanId, caraBayar, prioritas }, signal), "ambil"));

  const ambilNomorLama = (identitas: IdentitasPasienInput, slotId: string | null, caraBayar: CaraBayar) =>
    minta(async (signal) => {
      try {
        return terbit(await ambilNomorPasienLama({ identitas, slotId, caraBayar }, signal), "ambil");
      } catch (e) {
        if (!berkode(e, "FORBIDDEN_STATE")) throw e;
        return { type: "jadwalBaru", jadwal: await getJadwalAnjungan(signal), galat: galatDari(e) };
      }
    });

  const periksaKode = (kode: string) => minta(async (signal) => bukaTiket(await cariBooking(kode, signal)));

  const checkin = (kode: string) => minta(async (signal) => terbit(await checkinBooking(kode, signal), "checkin"));

  return { s, kirim, bukaPasienBaru, cariPasien, ambilNomorBaru, ambilNomorLama, periksaKode, checkin };
}

export type Anjungan = ReturnType<typeof useAnjungan>;
