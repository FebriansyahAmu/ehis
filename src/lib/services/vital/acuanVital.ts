import { usiaTahun } from "@/lib/pasien/usia";
import type { AcuanVital } from "@/lib/schemas/observation";
import { rsDayKey } from "@/lib/time/rsTime";
import { kelompokUmur } from "@/lib/vital/batas";

export function acuanPada(tanggalLahir: Date | null, waktu: Date): AcuanVital {
  const lahir = tanggalLahir && tanggalLahir.toISOString().slice(0, 10);
  const hari = rsDayKey(waktu);
  return { kelompok: kelompokUmur(lahir, hari), umurTahun: usiaTahun(lahir, hari) };
}
