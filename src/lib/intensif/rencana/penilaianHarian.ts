import type { IsiPantau } from "@/lib/intensif/pantau/isi";
import { camBisaDinilai, skalaDewasa } from "@/lib/intensif/pantau/nilai";
import type { KelompokUmur } from "@/lib/vital/batas";
import type { TidakDinilai } from "@/lib/vital/parameter";

const JAM_MS = 3_600_000;
const JAM_SEHARI = 24;

export interface PenilaianTercatat {
  waktu: Date;
  skalaNyeri: number | null;
  tidakDinilai: TidakDinilai;
  pantau: Pick<IsiPantau, "rass" | "cpot" | "cam" | "tidakDinilai"> | null;
}

interface SifatPenilaian {
  kunci: string;
  label: string;
  kali: number;
  hanyaDewasa: boolean;
  dinilai: (tercatat: PenilaianTercatat) => boolean;
}

const PENILAIAN = [
  {
    kunci: "nyeri", label: "Nyeri", kali: 6, hanyaDewasa: false,
    dinilai: ({ skalaNyeri, tidakDinilai: { skalaNyeri: alasan }, pantau }) =>
      skalaNyeri !== null || pantau?.cpot != null || (alasan !== undefined && alasan !== "Tidak_Diukur" && alasan !== "Dinilai_CPOT"),
  },
  {
    kunci: "sedasi", label: "Sedasi", kali: 6, hanyaDewasa: true,
    dinilai: ({ pantau }) => pantau !== null && (pantau.rass !== null || pantau.tidakDinilai.rass !== undefined),
  },
  {
    kunci: "delirium", label: "Delirium", kali: 2, hanyaDewasa: true,
    dinilai: ({ pantau }) =>
      pantau !== null && (pantau.cam !== null || pantau.tidakDinilai.cam !== undefined || (pantau.rass !== null && !camBisaDinilai(pantau.rass))),
  },
] as const satisfies readonly SifatPenilaian[];

export type KunciPenilaian = (typeof PENILAIAN)[number]["kunci"];

export interface PenilaianHarian {
  kunci: KunciPenilaian;
  label: string;
  jumlah: number;
  wajib: number;
  terakhirAt: string | null;
}

export const mulaiPenilaian = (masukAt: Date, kini: Date): Date => new Date(Math.max(masukAt.getTime(), kini.getTime() - JAM_SEHARI * JAM_MS));

export function hitungPenilaian(
  tercatat: readonly PenilaianTercatat[], { mulaiAt, kini, kelompok }: { mulaiAt: Date; kini: Date; kelompok: KelompokUmur | null },
): PenilaianHarian[] {
  const jam = (kini.getTime() - mulaiAt.getTime()) / JAM_MS;
  return PENILAIAN.filter(({ hanyaDewasa }) => !hanyaDewasa || skalaDewasa(kelompok)).map(({ kunci, label, kali, dinilai }) => {
    const waktu = tercatat.filter((t) => t.waktu >= mulaiAt && dinilai(t)).map((t) => t.waktu.getTime());
    return {
      kunci,
      label,
      jumlah: waktu.length,
      wajib: Math.floor((jam * kali) / JAM_SEHARI),
      terakhirAt: waktu.length > 0 ? new Date(Math.max(...waktu)).toISOString() : null,
    };
  });
}
