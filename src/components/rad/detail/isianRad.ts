import { pasangPerubahan, type IsianBerdasar, type KelompokMedan } from "@/lib/draf/gabungIsian";
import { jenisDraf, type AcuanDraf } from "@/lib/draf/simpananDraf";
import type { Keputusan, KunciTanya } from "@/lib/radiologi/kontras/aturanKontras";
import type { Golongan, Pencegahan, Regimen, Rute } from "@/lib/radiologi/kontras/katalogKontras";
import type { KontrasDTO } from "@/lib/schemas/rad/kontras";
import type { RadAkuisisiDTO, RadProteksiInput } from "@/lib/schemas/rad/radAkuisisi";
import { toLocalInputValue } from "@/lib/time/localTime";
import { bisaDitulis, dibatalkan, nilaiAkuisisi, type DrafEkspertise, type NilaiAkuisisi } from "./radDetail";

export interface IsianPelaksanaan {
  petugas: string[] | null;
  mulai: string;
  selesai: string;
  nilai: NilaiAkuisisi;
  proteksi: RadProteksiInput;
}

export interface IsianSkriningKontras {
  golongan: Golongan | "";
  jawab: Partial<Record<KunciTanya, string>>;
  pakaiLab: boolean;
  kreatinin: string;
  kreatininTanggal: string;
  keputusan: Keputusan | "";
  pencegahan: Pencegahan[] | null;
  regimen: Regimen | "";
  dokter: string | null;
  alasan: string;
}

export interface IsianPemberianKontras {
  zat: string;
  dosis: string;
  konsentrasi: string;
  rute: Rute | "";
  batch: string;
  waktu: string | null;
  alasan: string;
}

export const DRAF_EKSPERTISE = jenisDraf<IsianBerdasar<DrafEkspertise>>("ekspertise-rad", "Laporan ekspertise");
export const DRAF_AKUISISI = jenisDraf<IsianBerdasar<IsianPelaksanaan>>("akuisisi-rad", "Akuisisi dan dosis");
export const DRAF_SKRINING = jenisDraf<IsianBerdasar<IsianSkriningKontras>>("skrining-kontras", "Skrining kontras");
export const DRAF_PEMBERIAN = jenisDraf<IsianBerdasar<IsianPemberianKontras>>("pemberian-kontras", "Pemberian kontras");

const TANPA_PELINDUNG: RadProteksiInput = { apron: false, collar: false, gonadShield: false, thyroidShield: false };

export const drafTertutup = (status: string): AcuanDraf[] => [
  ...(bisaDitulis(status) ? [] : [DRAF_EKSPERTISE, DRAF_AKUISISI]),
  ...(dibatalkan(status) ? [DRAF_SKRINING, DRAF_PEMBERIAN] : []),
];

const waktuIsian = (iso: string | null | undefined): string => (iso ? toLocalInputValue(iso) : "");

export const isianPelaksanaan = (akuisisi: RadAkuisisiDTO | null): IsianPelaksanaan => ({
  petugas: akuisisi?.radiografer.map((r) => r.pegawaiId) ?? null,
  mulai: waktuIsian(akuisisi?.mulaiAt),
  selesai: waktuIsian(akuisisi?.selesaiAt),
  nilai: nilaiAkuisisi(akuisisi),
  proteksi: akuisisi?.proteksi ?? TANPA_PELINDUNG,
});

export function isianSkrining({ skrining, kreatinin }: Pick<KontrasDTO, "skrining" | "kreatinin">, rencana: Golongan | null): IsianSkriningKontras {
  const lama = skrining?.isian;
  const luar = lama?.kreatininSumber === "luar" ? lama : null;
  return {
    golongan: lama?.golongan ?? rencana ?? "",
    jawab: lama
      ? {
          asma: lama.asma ?? undefined,
          penyekatBeta: lama.penyekatBeta ?? undefined,
          ginjal: lama.ginjal ?? undefined,
          metformin: lama.metformin ?? undefined,
          tiroid: lama.tiroid ?? undefined,
          hamil: lama.hamil ?? undefined,
        }
      : {},
    pakaiLab: Boolean(kreatinin) && (!lama || lama.kreatininSumber === "lab"),
    kreatinin: typeof luar?.kreatinin === "number" ? String(luar.kreatinin).replace(".", ",") : "",
    kreatininTanggal: luar?.kreatininTanggal ?? "",
    keputusan: "",
    pencegahan: null,
    regimen: "",
    dokter: null,
    alasan: "",
  };
}

const SUMBER_KREATININ: KelompokMedan<IsianSkriningKontras> = [["pakaiLab", "kreatinin", "kreatininTanggal"]];

export const pasangSkrining = (isi: IsianBerdasar<IsianSkriningKontras>, terbaru: IsianSkriningKontras): IsianSkriningKontras =>
  pasangPerubahan(isi, terbaru, SUMBER_KREATININ);

export const isianPemberian = (dosisMl: number | null, rute: Rute | ""): IsianPemberianKontras => ({
  zat: "",
  dosis: dosisMl ? String(dosisMl) : "",
  konsentrasi: "",
  rute,
  batch: "",
  waktu: null,
  alasan: "",
});
