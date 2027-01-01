import type { ObservationDTO, RingkasVitalDTO } from "@/lib/schemas/observation";
import { angkaVital } from "@/lib/vital/bacaan";
import { rincianGcs, totalGcs } from "@/lib/vital/gcs";
import { LABEL_KESADARAN } from "@/lib/vital/parameter";
import { tulisTekanan } from "@/lib/vital/tekanan";
import type { TVVSummaryItem } from "./resumeMedikTypes";

const TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" });
const TANPA_NILAI = "—";

function keTtv(o: ObservationDTO, label: TVVSummaryItem["label"]): TVVSummaryItem {
  const { vitalSigns: v, statusKesadaran } = o;
  return {
    label,
    tanggal: `${TANGGAL.format(new Date(o.waktuObservasi))} ${o.jam}`,
    tekananDarah: tulisTekanan(v) ?? "",
    nadi: v.nadi,
    rr: v.respirasi,
    suhu: v.suhu,
    spo2: v.spo2,
    gcs: totalGcs(v) ?? rincianGcs(o),
    kesadaran: statusKesadaran ? LABEL_KESADARAN[statusKesadaran] : "",
  };
}

export interface TtvResume {
  ttvMasuk: TVVSummaryItem | null;
  ttvPulang: TVVSummaryItem | null;
}

export const ttvDariRingkas = ({ pertama, terakhir, jumlah }: Pick<RingkasVitalDTO, "pertama" | "terakhir" | "jumlah">): TtvResume => ({
  ttvMasuk: pertama && keTtv(pertama, "Masuk"),
  ttvPulang: terakhir && jumlah > 1 ? keTtv(terakhir, "Pulang") : null,
});

export function ttvSnap(ttv: TVVSummaryItem | null): Omit<TVVSummaryItem, "label"> | null {
  if (!ttv) return null;
  const { tanggal, tekananDarah, nadi, rr, suhu, spo2, gcs, kesadaran } = ttv;
  return { tanggal, tekananDarah, nadi, rr, suhu, spo2, gcs, kesadaran };
}

const tulis = (nilai: number | string | null | undefined): string => (typeof nilai === "number" ? angkaVital(nilai) : nilai) || TANPA_NILAI;

const BARIS = [
  ["Tekanan darah (mmHg)", "tekananDarah"],
  ["Nadi (x/mnt)", "nadi"],
  ["Laju napas (x/mnt)", "rr"],
  ["Suhu (°C)", "suhu"],
  ["SpO₂ (%)", "spo2"],
  ["GCS", "gcs"],
  ["Kesadaran", "kesadaran"],
] as const;

export const barisTtv = (masuk: TVVSummaryItem | null, pulang: TVVSummaryItem | null): [judul: string, masuk: string, pulang: string][] =>
  BARIS.map(([judul, kunci]) => [judul, tulis(masuk?.[kunci]), tulis(pulang?.[kunci])]);
