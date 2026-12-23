import { memuatKata, menitSejak, type DaftarAntrean } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";

export const TAHAP_FARMASI = ["dipanggil", "siap", "telaah", "selesai"] as const;
export type TahapFarmasi = (typeof TAHAP_FARMASI)[number];
export type SaringFarmasi = TahapFarmasi | "berjalan";

export interface AntreanFarmasi {
  antrean: AntreanDTO;
  tahap: TahapFarmasi;
}

const TAHAP: Partial<Record<StatusAntrean, TahapFarmasi>> = {
  DipanggilFarmasi: "dipanggil",
  DilayaniFarmasi: "siap",
  MenungguFarmasi: "telaah",
};

const lewatFarmasi = (a: AntreanDTO): boolean => a.tasks.some((t) => t.taskid === 6 || t.taskid === 7);

function tahapFarmasi(a: AntreanDTO): TahapFarmasi | null {
  if (a.status === "Selesai") return lewatFarmasi(a) ? "selesai" : null;
  return TAHAP[a.status] ?? null;
}

const selesaiPoli = (a: AntreanDTO): string => a.tasks.find((t) => t.taskid === 5)?.waktu ?? a.statusAt;

function bandingkan(x: AntreanFarmasi, y: AntreanFarmasi): number {
  const antartahap = TAHAP_FARMASI.indexOf(x.tahap) - TAHAP_FARMASI.indexOf(y.tahap);
  if (antartahap !== 0) return antartahap;
  const [a, b] = [x.antrean, y.antrean];
  if (x.tahap === "selesai") return b.statusAt.localeCompare(a.statusAt);
  return (
    Number(b.prioritas) - Number(a.prioritas) || a.statusAt.localeCompare(b.statusAt) || a.id.localeCompare(b.id)
  );
}

export const susunAntreanFarmasi = (daftar: DaftarAntrean): AntreanFarmasi[] =>
  [...daftar.values()]
    .flatMap((antrean) => {
      const tahap = tahapFarmasi(antrean);
      return tahap ? [{ antrean, tahap }] : [];
    })
    .sort(bandingkan);

export const cocokTahap = ({ tahap }: AntreanFarmasi, saring: SaringFarmasi): boolean =>
  saring === "berjalan" ? tahap !== "selesai" : tahap === saring;

export function cariAntrean(daftar: readonly AntreanFarmasi[], kata: string): AntreanFarmasi[] {
  const dicari = kata.trim().toLowerCase();
  return daftar.filter(({ antrean }) => dicari === "" || memuatKata(antrean, dicari));
}

export const jumlahTahap = (daftar: readonly AntreanFarmasi[], saring: SaringFarmasi): number =>
  daftar.filter((a) => cocokTahap(a, saring)).length;

export const lamaDiFarmasi = ({ antrean, tahap }: AntreanFarmasi, sekarang: number): number | null =>
  tahap === "selesai" ? null : menitSejak(selesaiPoli(antrean), sekarang);
