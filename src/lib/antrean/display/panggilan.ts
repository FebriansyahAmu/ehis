import type { DisplayDTO, PanggilanDTO } from "@/lib/schemas/antrean/display";
import { TahapPanggil } from "@/lib/schemas/antrean/nilai";

const BATAS_BASI_MS = 60_000;

export const TAHAP_TAMPIL = [...TahapPanggil.options, "Semua"] as const;
export type TahapTampil = (typeof TAHAP_TAMPIL)[number];

export const JUDUL_TAHAP: Record<TahapTampil, string> = {
  Admisi: "Antrean pendaftaran",
  Poli: "Antrean poliklinik",
  Farmasi: "Antrean farmasi",
  Semua: "Antrean pasien",
};

export const ID_CONTOH = "contoh";

const CONTOH: Record<TahapPanggil, Pick<PanggilanDTO, "nomor" | "tujuan" | "poli">> = {
  Admisi: { nomor: "A-00", tujuan: "Loket pendaftaran", poli: "contoh panggilan" },
  Poli: { nomor: "INT-00", tujuan: "Poliklinik", poli: null },
  Farmasi: { nomor: "FA-000", tujuan: "Loket farmasi", poli: null },
};

export const panggilanContoh = (tahap: TahapPanggil): PanggilanDTO => ({
  id: ID_CONTOH,
  tahap,
  ...CONTOH[tahap],
  panggilanKe: 1,
  masihDipanggil: true,
  dipanggilAt: new Date().toISOString(),
});

export const sesuaiTahap = (tampil: TahapTampil, tahap: TahapPanggil): boolean => tampil === "Semua" || tampil === tahap;

export const panggilanTampil = (panggilan: readonly PanggilanDTO[], tampil: TahapTampil): PanggilanDTO[] =>
  panggilan
    .filter((p) => sesuaiTahap(tampil, p.tahap))
    .sort((a, b) => b.dipanggilAt.localeCompare(a.dipanggilAt) || b.id.localeCompare(a.id));

export const panggilanUtama = (terbaruDulu: readonly PanggilanDTO[]): PanggilanDTO | undefined =>
  terbaruDulu.find((p) => p.masihDipanggil) ?? terbaruDulu.at(0);

export const jumlahMenunggu = (menunggu: DisplayDTO["menunggu"], tampil: TahapTampil): number =>
  TahapPanggil.options.filter((t) => sesuaiTahap(tampil, t)).reduce((n, t) => n + menunggu[t], 0);

export function panggilanBaru(sudah: ReadonlySet<string>, { waktu, panggilan }: DisplayDTO): PanggilanDTO[] {
  const batas = Date.parse(waktu) - BATAS_BASI_MS;
  return panggilanTampil(panggilan, "Semua")
    .filter((p) => !sudah.has(p.id) && Date.parse(p.dipanggilAt) >= batas)
    .reverse();
}

export function teksUcapan({ nomor, tujuan }: Pick<PanggilanDTO, "nomor" | "tujuan">): string {
  const [awalan, angka] = nomor.split("-");
  return `Nomor antrean, ${[...awalan].join(", ")}, ${Number(angka)}. Silakan menuju ${tujuan.replace(/\s*&\s*/g, " dan ")}.`;
}
