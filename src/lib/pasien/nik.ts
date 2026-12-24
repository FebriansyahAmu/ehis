import { localYmd } from "@/lib/time/localTime";

export function tanggalAda(tahun: number, bulan: number, hari: number): boolean {
  if (bulan < 1 || bulan > 12 || hari < 1) return false;
  return hari <= new Date(tahun, bulan, 0).getDate();
}

export function infoDariNik(nik: string, kini = new Date()): { tanggalLahir: string; gender: "L" | "P" } | null {
  if (!/^\d{16}$/.test(nik)) return null;
  const [hariKode, bulan, tahunKode] = [6, 8, 10].map((awal) => Number(nik.slice(awal, awal + 2)));
  const perempuan = hariKode > 40;
  const hari = perempuan ? hariKode - 40 : hariKode;
  const tahun = tahunKode + (tahunKode > kini.getFullYear() % 100 ? 1900 : 2000);
  if (!tanggalAda(tahun, bulan, hari)) return null;
  const tanggalLahir = localYmd(new Date(tahun, bulan - 1, hari));
  return tanggalLahir > localYmd(kini) ? null : { tanggalLahir, gender: perempuan ? "P" : "L" };
}
