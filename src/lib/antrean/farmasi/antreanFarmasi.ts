import { DISIAPKAN, depoLain } from "@/lib/antrean/aturan/farmasi";
import { memuatKata, menitSejak, urutNomorFarmasi, type DaftarAntrean } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { STATUS_DI_FARMASI, type StatusAntrean } from "@/lib/schemas/antrean/nilai";
import type { PosDTO } from "@/lib/schemas/antrean/pengaturan";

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
  Selesai: "selesai",
};

const tahapFarmasi = (a: AntreanDTO): TahapFarmasi | null =>
  a.nomorFarmasi === null ? null : (TAHAP[a.status] ?? null);

export const belumAmbilNomor = (a: AntreanDTO): boolean =>
  a.nomorFarmasi === null && (a.status === "DilayaniPoli" || STATUS_DI_FARMASI.includes(a.status));

export interface ResepDepo {
  status: string;
  depoKode?: string | null;
  depoNama?: string;
}

export function obatDiDepoLain(resep: readonly ResepDepo[], pos: PosDTO | undefined): string | null {
  const disiapkan = resep
    .filter((r) => DISIAPKAN.includes(r.status))
    .map((r) => ({ depoKode: r.depoKode ?? null, depoNama: r.depoNama ?? "depo lain" }));
  return depoLain(disiapkan, pos?.depo.map((d) => d.kode) ?? []);
}

const selesaiPoli = (a: AntreanDTO): string => a.tasks.find((t) => t.taskid === 5)?.waktu ?? a.statusAt;

export const BATAS_TANPA_NOMOR = 30;

export const lamaTanpaNomor = (daftar: Iterable<AntreanDTO>, sekarang: number): AntreanDTO[] =>
  Array.from(daftar).filter(
    (a) =>
      STATUS_DI_FARMASI.includes(a.status) &&
      belumAmbilNomor(a) &&
      menitSejak(selesaiPoli(a), sekarang) >= BATAS_TANPA_NOMOR,
  );

function bandingkan(x: AntreanFarmasi, y: AntreanFarmasi): number {
  const antartahap = TAHAP_FARMASI.indexOf(x.tahap) - TAHAP_FARMASI.indexOf(y.tahap);
  if (antartahap !== 0) return antartahap;
  return x.tahap === "selesai"
    ? y.antrean.statusAt.localeCompare(x.antrean.statusAt)
    : urutNomorFarmasi(x.antrean, y.antrean);
}

export const susunAntreanFarmasi = (daftar: DaftarAntrean): AntreanFarmasi[] =>
  [...daftar.values()]
    .flatMap((antrean) => {
      const tahap = tahapFarmasi(antrean);
      return tahap ? [{ antrean, tahap }] : [];
    })
    .sort(bandingkan);

export const antreanPerKunjungan = (daftar: Iterable<AntreanDTO>): ReadonlyMap<string, AntreanDTO> =>
  new Map(Array.from(daftar).flatMap((a) => (a.kunjunganId ? [[a.kunjunganId, a] as const] : [])));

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
