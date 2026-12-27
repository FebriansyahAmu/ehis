import type { HitunganPerubahan } from "@/lib/master/beranda/perubahan";
import { angka } from "../labelMaster";

export const SERI = [
  { kunci: "baru", label: "Ditambahkan", warna: "bg-emerald-700" },
  { kunci: "diubah", label: "Terakhir diubah", warna: "bg-sky-500" },
  { kunci: "dihapus", label: "Dihapus", warna: "bg-slate-400" },
] as const satisfies readonly { kunci: keyof HitunganPerubahan; label: string; warna: string }[];

export const seriTerisi = (n: HitunganPerubahan) =>
  SERI.filter(({ kunci }) => n[kunci] > 0).map((seri) => ({ ...seri, teks: `${angka(n[seri.kunci])} ${seri.label.toLowerCase()}` }));

export const sebutPerubahan = (n: HitunganPerubahan): string =>
  seriTerisi(n).map(({ teks }) => teks).join(", ") || "Tidak ada perubahan";
