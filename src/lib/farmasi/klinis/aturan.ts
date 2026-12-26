import { rentangHasil } from "@/lib/lab/angkaHasil";
import { alasanTolakTulis, type KeadaanKunjungan } from "@/lib/kunjungan/tulisRekamMedis";
import type { CatatanDTO, CatatanKlinisDTO, IsiLanjutan, ParameterPantau } from "@/lib/schemas/farmasi/klinis";
import type { JenisCatatan, JenisLanjutan, Kausalitas } from "./katalog";

const MENIT_MS = 60_000;
const TOLERANSI_MS = 5 * MENIT_MS;

export type PosisiNilai = "di bawah" | "dalam target" | "di atas";

export function posisiNilai(nilai: string, { bawah, atas }: Pick<ParameterPantau, "bawah" | "atas">): PosisiNilai | null {
  if (bawah === null && atas === null) return null;
  const rentang = rentangHasil(nilai);
  if (!rentang) return null;
  if (bawah !== null && rentang.min < bawah) return "di bawah";
  if (atas !== null && rentang.max > atas) return "di atas";
  return "dalam target";
}

export function tulisTarget({ bawah, atas, satuan }: Pick<ParameterPantau, "bawah" | "atas" | "satuan">): string {
  const angka = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 4 });
  const rentang = bawah !== null && atas !== null
    ? `${angka(bawah)}–${angka(atas)}`
    : bawah !== null ? `minimal ${angka(bawah)}` : atas !== null ? `maksimal ${angka(atas)}` : null;
  return rentang ? [rentang, satuan].filter(Boolean).join(" ") : "Tanpa batas angka";
}

type Lanjutan<J extends JenisLanjutan> = CatatanDTO["lanjutan"][number] & { data: Extract<IsiLanjutan, { jenis: J }> };

export function lanjutanJenis<J extends JenisLanjutan>({ lanjutan }: Pick<CatatanDTO, "lanjutan">, jenis: J): Lanjutan<J>[] {
  return lanjutan.filter((l): l is Lanjutan<J> => l.data.jenis === jenis);
}

export const kausalitasTerakhir = (efek: Pick<CatatanDTO<"EfekSamping">, "isi" | "lanjutan">): Kausalitas | null =>
  lanjutanJenis(efek, "Perkembangan").findLast((p) => p.data.kausalitas)?.data.kausalitas ?? efek.isi.kausalitas;

export function perluTindakLanjut(catatan: CatatanKlinisDTO): boolean {
  switch (catatan.jenis) {
    case "Pemantauan":
      return lanjutanJenis(catatan, "Selesai").length === 0;
    case "EfekSamping":
      return lanjutanJenis(catatan, "Pelaporan").length === 0;
    case "Masalah":
      return (lanjutanJenis(catatan, "Tanggapan").at(-1)?.data.hasil ?? "Belum diketahui") === "Belum diketahui";
  }
}

export const halanganCatat = (jenis: JenisCatatan, kunjungan: KeadaanKunjungan): string | null =>
  alasanTolakTulis(kunjungan, { saatTerkunci: jenis === "EfekSamping", sebelumDiterima: jenis === "EfekSamping" });

export interface PalingAwal {
  pada: Date;
  sebutan: string;
}

export function galatWaktu(waktu: Date, kini: Date, sejak: PalingAwal | null): string | null {
  if (waktu.getTime() > kini.getTime() + TOLERANSI_MS) return "Waktunya belum terjadi";
  return sejak && waktu.getTime() < Math.floor(sejak.pada.getTime() / MENIT_MS) * MENIT_MS ? `Waktunya sebelum ${sejak.sebutan}` : null;
}
