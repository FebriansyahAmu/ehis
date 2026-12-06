// Simulasi C-A24 (ringkasan periode) di browser — dihitung dari data contoh dengan agregator yang SAMA dengan
// server (`ringkasPeriode`). Hari ini = tanggal lokal peramban (data contoh dibangun relatif terhadap hari ini).

import { ringkasPeriode } from "@/lib/eklaim/periode";
import type { PeriodeDTO } from "@/lib/schemas/eklaim/klaim";
import { data } from "./storeContoh";

function hariIniLokal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getPeriodeContoh(): PeriodeDTO {
  const { kandidat, klaim } = data();
  return ringkasPeriode(
    hariIniLokal(),
    kandidat.map((k) => ({ bulan: k.tenggat.bulanLayanan, jenisRawat: k.jenisRawat, sudahPulang: k.pulangAt !== null })),
    klaim.map((k) => ({ bulan: k.tenggat.bulanLayanan, jenisRawat: k.jenisRawat, tahap: k.tahap, statusBpjs: k.statusBpjs })),
  );
}
