import { useReducer, useRef } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import {
  ambilNomorPasienBaru,
  ambilNomorPasienLama,
  cariBooking,
  checkinBooking,
  getJadwalAnjungan,
  getKesiapanAnjungan,
  periksaPasien,
} from "@/lib/api/antrean/anjungan";
import { ApiError } from "@/lib/api/client";
import type { IdentitasPasienInput } from "@/lib/schemas/antrean/anjungan";
import type { CaraBayar } from "@/lib/schemas/antrean/nilai";
import { AWAL, bukaPasien, bukaTiket, reducer, terbit, type Aksi, type Galat } from "./apmState";

const BATAS_TUNGGU = 15_000;

const berkode = (e: unknown, kode: string) => e instanceof ApiError && e.code === kode;
const galatDari = (e: unknown): Galat => ({ pesan: pesanGalat(e), takDitemukan: berkode(e, "NOT_FOUND") });
const gagal = (e: unknown): Aksi => ({ type: "gagal", galat: galatDari(e) });

export function useAnjungan() {
  const [s, terapkan] = useReducer(reducer, AWAL);
  const berjalan = useRef(false);

  const kirim = (aksi: Aksi) => {
    if (!berjalan.current) terapkan(aksi);
  };

  const minta = async (kerja: (signal: AbortSignal) => Promise<Aksi>) => {
    if (berjalan.current) return;
    berjalan.current = true;
    terapkan({ type: "mulai" });
    const hasil = await kerja(AbortSignal.timeout(BATAS_TUNGGU)).catch(gagal);
    berjalan.current = false;
    terapkan(hasil);
  };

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
