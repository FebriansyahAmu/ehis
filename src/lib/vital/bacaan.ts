import { jamLokal, localYmd, waktuSingkat } from "@/lib/time/localTime";
import { rincianGcs, totalGcs } from "./gcs";
import { LABEL_ALASAN, LABEL_KESADARAN, LABEL_PARAMETER, PARAMETER_VITAL, type AlasanTidakDinilai, type ParameterVital, type Pengukuran } from "./parameter";
import { mapDari, tulisTekanan } from "./tekanan";
import type { VitalTerkini } from "./terkini";

export const UKURAN_TAMPIL = ["td", "nadi", "respirasi", "suhu", "spo2", "gcs", "skalaNyeri", "kesadaran"] as const;
export type UkuranTampil = (typeof UKURAN_TAMPIL)[number];

export interface Bacaan {
  ukuran: UkuranTampil;
  label: string;
  singkat: string;
  nilai: string | null;
  satuan: string;
  rinci: string | null;
  alasan: string | null;
  waktu: string | null;
}

const SEBUTAN: Record<UkuranTampil, Pick<Bacaan, "label" | "singkat" | "satuan">> = {
  td: { label: "Tekanan darah", singkat: "TD", satuan: "mmHg" },
  nadi: { label: "Nadi", singkat: "Nadi", satuan: "x/mnt" },
  respirasi: { label: "Laju napas", singkat: "RR", satuan: "x/mnt" },
  suhu: { label: "Suhu", singkat: "Suhu", satuan: "°C" },
  spo2: { label: "Saturasi oksigen", singkat: "SpO₂", satuan: "%" },
  gcs: { label: "GCS", singkat: "GCS", satuan: "/15" },
  skalaNyeri: { label: "Skala nyeri", singkat: "Nyeri", satuan: "/10" },
  kesadaran: { label: "Kesadaran", singkat: "Kesadaran", satuan: "" },
};

type PengukuranTerbaca = Pengukuran & Partial<Pick<VitalTerkini, "waktu">>;

const BAGIAN_GCS = ["gcsEye", "gcsVerbal", "gcsMotor"] as const;
const ANGKA = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

export const angkaVital = (nilai: number | null | undefined): string | null => (nilai == null ? null : ANGKA.format(nilai));

function sebutMap({ vitalSigns, waktu }: PengukuranTerbaca): string | null {
  const map = mapDari(vitalSigns);
  if (!map) return null;
  if (map.asal === "Terhitung") return `MAP ${map.nilai}`;
  const jamLain = waktu?.mapArteri && waktu.mapArteri !== waktu.td ? ` ${waktuSingkat(waktu.mapArteri)}` : "";
  return `MAP arteri ${map.nilai}${jamLain}`;
}

function isi(ukuran: UkuranTampil, pengukuran: PengukuranTerbaca): Pick<Bacaan, "nilai" | "rinci"> & { satuan?: string } {
  const { vitalSigns: v, statusKesadaran } = pengukuran;
  if (ukuran === "td") return { nilai: tulisTekanan(v), rinci: sebutMap(pengukuran) };
  if (ukuran === "gcs") {
    const total = totalGcs(v);
    const rinci = rincianGcs(pengukuran);
    return total === null ? { nilai: rinci, rinci: null, satuan: "" } : { nilai: String(total), rinci };
  }
  if (ukuran === "kesadaran") return { nilai: statusKesadaran && LABEL_KESADARAN[statusKesadaran], rinci: null };
  return { nilai: angkaVital(v[ukuran]), rinci: null };
}

const parameterDari = (ukuran: UkuranTampil): readonly ParameterVital[] => (ukuran === "gcs" ? BAGIAN_GCS : [ukuran]);

export function bacaUkuran(ukuran: UkuranTampil, pengukuran: PengukuranTerbaca): Bacaan {
  const { tidakDinilai, waktu } = pengukuran;
  const parameter = parameterDari(ukuran);
  const terbaca = { ...SEBUTAN[ukuran], ...isi(ukuran, pengukuran) };
  const alasan = parameter.map((p) => tidakDinilai[p]).find((a) => a && a !== "Tidak_Diukur");
  return {
    ukuran,
    ...terbaca,
    alasan: terbaca.nilai === null && alasan ? LABEL_ALASAN[alasan] : null,
    waktu: waktu?.[parameter[0]] ?? null,
  };
}

export const bacaVital = (pengukuran: PengukuranTerbaca): Bacaan[] =>
  UKURAN_TAMPIL.map((ukuran) => bacaUkuran(ukuran, pengukuran));

const TANPA_KETERANGAN: readonly AlasanTidakDinilai[] = ["Tidak_Diukur", "Palpasi"];

export function sebutAlasan({ tidakDinilai }: Pick<Pengukuran, "tidakDinilai">): string | null {
  const menurutAlasan = new Map<AlasanTidakDinilai, string[]>();
  for (const parameter of PARAMETER_VITAL) {
    const alasan = tidakDinilai[parameter];
    if (!alasan || TANPA_KETERANGAN.includes(alasan)) continue;
    menurutAlasan.set(alasan, [...(menurutAlasan.get(alasan) ?? []), LABEL_PARAMETER[parameter]]);
  }
  return [...menurutAlasan].map(([alasan, parameter]) => `${parameter.join(", ")}: ${LABEL_ALASAN[alasan].toLowerCase()}`).join("; ") || null;
}

export function waktuLain(waktu: string | null, terakhirAt: string | null | undefined): string | null {
  if (!waktu || waktu === terakhirAt) return null;
  return terakhirAt && localYmd(waktu) === localYmd(terakhirAt) ? jamLokal(waktu) : waktuSingkat(waktu);
}

export const ukuranLama = (terkini: VitalTerkini, terakhirAt: string): Bacaan[] =>
  bacaVital(terkini).filter(({ waktu }) => waktu !== null && waktu !== terakhirAt);
