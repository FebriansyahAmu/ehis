import type { IGDVitalSigns } from "@/lib/data";

export type TingkatVital = "normal" | "waspada" | "kritis" | "kosong";
export type KunciVital = "td" | "nadi" | "rr" | "spo2" | "suhu" | "gcs" | "nyeri";

export interface BacaanVital {
  kunci: KunciVital;
  label: string;
  nama: string;
  nilai: string;
  satuan: string;
  tingkat: TingkatVital;
}

const BELUM = "—";

export const totalGcs = ({ gcsEye, gcsVerbal, gcsMotor }: IGDVitalSigns): number => gcsEye + gcsVerbal + gcsMotor;

const luar = (v: number, bawah: number, atas: number) => v < bawah || v > atas;

const tingkat = (kritis: boolean, waspada: boolean): TingkatVital => (kritis && "kritis") || (waspada && "waspada") || "normal";

const PARAMETER: readonly (Omit<BacaanVital, "nilai" | "tingkat"> & {
  nilai: (v: IGDVitalSigns) => string | number;
  tingkat: (v: IGDVitalSigns) => TingkatVital;
})[] = [
  {
    kunci: "td", label: "TD", nama: "Tekanan darah", satuan: "mmHg",
    nilai: (v) => `${v.tdSistolik}/${v.tdDiastolik}`,
    tingkat: ({ tdSistolik: s, tdDiastolik: d }) => tingkat(luar(s, 80, 180) || luar(d, 50, 120), luar(s, 90, 140) || luar(d, 60, 90)),
  },
  { kunci: "nadi", label: "Nadi", nama: "Denyut nadi", satuan: "bpm", nilai: (v) => v.nadi, tingkat: ({ nadi: n }) => tingkat(luar(n, 40, 130), luar(n, 60, 100)) },
  { kunci: "rr", label: "RR", nama: "Laju napas", satuan: "/mnt", nilai: (v) => v.respirasi, tingkat: ({ respirasi: r }) => tingkat(luar(r, 8, 30), luar(r, 12, 20)) },
  { kunci: "spo2", label: "SpO₂", nama: "Saturasi oksigen", satuan: "%", nilai: (v) => v.spo2, tingkat: ({ spo2 }) => tingkat(spo2 < 90, spo2 < 95) },
  { kunci: "suhu", label: "Suhu", nama: "Suhu", satuan: "°C", nilai: (v) => v.suhu, tingkat: ({ suhu }) => tingkat(luar(suhu, 35, 39.5), luar(suhu, 36, 37.5)) },
  { kunci: "gcs", label: "GCS", nama: "GCS", satuan: "/15", nilai: totalGcs, tingkat: (v) => tingkat(totalGcs(v) <= 8, totalGcs(v) <= 12) },
  { kunci: "nyeri", label: "Nyeri", nama: "Skala nyeri", satuan: "/10", nilai: (v) => v.skalaNyeri, tingkat: ({ skalaNyeri: n }) => tingkat(n >= 7, n >= 4) },
];

export const bacaanVital = (vital: IGDVitalSigns | null): BacaanVital[] =>
  PARAMETER.map(({ nilai, tingkat: nilaiTingkat, ...tetap }) => ({
    ...tetap,
    nilai: vital ? String(nilai(vital)) : BELUM,
    tingkat: vital ? nilaiTingkat(vital) : "kosong",
  }));
