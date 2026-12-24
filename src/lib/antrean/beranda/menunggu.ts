import { sebutPoli } from "@/lib/antrean/apm/tiket";
import { menitSejak } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";

export const TITIK_TUNGGU = ["loket", "poli", "farmasi"] as const;
export type TitikTunggu = (typeof TITIK_TUNGGU)[number];

const TITIK: Partial<Record<StatusAntrean, TitikTunggu>> = {
  MenungguAdmisi: "loket",
  MenungguPoli: "poli",
  MenungguFarmasi: "farmasi",
};

const titikDari = ({ status, nomorFarmasi }: AntreanDTO): TitikTunggu | undefined =>
  status === "MenungguFarmasi" && nomorFarmasi === null ? undefined : TITIK[status];

export interface Penunggu {
  antrean: AntreanDTO;
  titik: TitikTunggu;
  menit: number;
}

export const penunggu = (daftar: readonly AntreanDTO[], sekarang: number): Penunggu[] =>
  daftar
    .flatMap((antrean) => {
      const titik = titikDari(antrean);
      return titik ? [{ antrean, titik, menit: menitSejak(antrean.statusAt, sekarang) }] : [];
    })
    .sort((a, b) => a.antrean.statusAt.localeCompare(b.antrean.statusAt));

export interface RingkasanTitik {
  titik: TitikTunggu;
  jumlah: number;
  terlama: number | null;
}

export const perTitik = (menunggu: readonly Penunggu[]): RingkasanTitik[] =>
  TITIK_TUNGGU.map((titik) => {
    const disini = menunggu.filter((p) => p.titik === titik);
    return { titik, jumlah: disini.length, terlama: disini[0]?.menit ?? null };
  });

export function tempatTunggu({ antrean, titik }: Penunggu): string {
  if (titik === "farmasi") return "farmasi";
  if (titik === "poli") return antrean.poli ? sebutPoli(antrean.poli.nama) : "poliklinik";
  return antrean.loket?.nama ?? "loket admisi";
}
