import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { STATUS_GUGUR, SumberAntrean, type StatusAntrean } from "@/lib/schemas/antrean/nilai";

const TAHAP = [
  { key: "belumHadir", label: "Belum hadir", kosong: "tidak ada booking", status: { Booked: "belum check-in" } },
  {
    key: "admisi",
    label: "Loket",
    kosong: "kosong",
    status: { MenungguAdmisi: "menunggu", DipanggilAdmisi: "dipanggil", DilayaniAdmisi: "dilayani" },
  },
  {
    key: "poli",
    label: "Poli",
    kosong: "kosong",
    status: { MenungguPoli: "menunggu", DipanggilPoli: "dipanggil", DilayaniPoli: "dilayani" },
  },
  {
    key: "farmasi",
    label: "Farmasi",
    kosong: "kosong",
    status: { MenungguFarmasi: "menunggu", DipanggilFarmasi: "dipanggil", DilayaniFarmasi: "obat disiapkan" },
  },
  { key: "selesai", label: "Selesai", kosong: "belum ada", status: { Selesai: "pelayanan tuntas" } },
] as const satisfies readonly {
  key: string;
  label: string;
  kosong: string;
  status: Partial<Record<StatusAntrean, string>>;
}[];

export type KunciTahap = (typeof TAHAP)[number]["key"];

const DI_RUMAH_SAKIT: readonly KunciTahap[] = ["admisi", "poli", "farmasi"];

export interface Tahap {
  key: KunciTahap;
  label: string;
  jumlah: number;
  rincian: string;
}

export interface AlurPasien {
  tahap: Tahap[];
  gugur: number;
  total: number;
  terpadat: KunciTahap | null;
}

function terpadatDari(tahap: readonly Tahap[]): KunciTahap | null {
  const [pertama, kedua] = tahap
    .filter((t) => DI_RUMAH_SAKIT.includes(t.key) && t.jumlah > 0)
    .toSorted((a, b) => b.jumlah - a.jumlah);
  return pertama && pertama.jumlah > (kedua?.jumlah ?? 0) ? pertama.key : null;
}

export function alurPasien(daftar: readonly Pick<AntreanDTO, "status">[]): AlurPasien {
  const tahap = TAHAP.map(({ key, label, kosong, status }): Tahap => {
    const bagian = Object.entries(status).map(([s, teks]) => ({
      teks,
      jumlah: daftar.filter((a) => a.status === s).length,
    }));
    const terisi = bagian.filter((b) => b.jumlah > 0);
    return {
      key,
      label,
      jumlah: terisi.reduce((n, b) => n + b.jumlah, 0),
      rincian: terisi.map((b) => (bagian.length > 1 ? `${b.jumlah} ${b.teks}` : b.teks)).join(", ") || kosong,
    };
  });
  return {
    tahap,
    gugur: daftar.filter((a) => STATUS_GUGUR.includes(a.status)).length,
    total: daftar.length,
    terpadat: terpadatDari(tahap),
  };
}

export interface JumlahSumber {
  sumber: SumberAntrean;
  jumlah: number;
}

export const jumlahSumber = (daftar: readonly Pick<AntreanDTO, "sumber">[]): JumlahSumber[] =>
  SumberAntrean.options.map((sumber) => ({ sumber, jumlah: daftar.filter((a) => a.sumber === sumber).length }));
