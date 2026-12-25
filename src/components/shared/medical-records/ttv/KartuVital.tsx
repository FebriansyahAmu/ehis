import type { IGDVitalSigns } from "@/lib/data";
import { cn } from "@/lib/utils";
import { totalGcs } from "./bacaanVital";

export type VStatus = "normal" | "warning" | "critical";

export const tdStatus   = (s: number, d: number): VStatus =>
  (s < 90 || d < 60) ? "critical" : (s > 140 || d > 90) ? "warning" : "normal";
export const nadiStatus = (v: number): VStatus =>
  (v > 120 || v < 50) ? "critical" : (v > 100 || v < 60) ? "warning" : "normal";
export const rrStatus   = (v: number): VStatus =>
  (v > 30 || v < 10) ? "critical" : v > 20 ? "warning" : "normal";
export const suhuStatus = (v: number): VStatus =>
  (v >= 39 || v < 35) ? "critical" : v >= 37.5 ? "warning" : "normal";
export const spo2Status = (v: number): VStatus =>
  v < 90 ? "critical" : v < 95 ? "warning" : "normal";
export const gcsStatus  = (v: number): VStatus =>
  v <= 8 ? "critical" : v <= 12 ? "warning" : "normal";
export const nyeriStatus = (v: number): VStatus =>
  v >= 7 ? "critical" : v >= 4 ? "warning" : "normal";

export const VCARD_CLS: Record<VStatus, { card: string; value: string; label: string }> = {
  normal:   { card: "border-emerald-200 bg-emerald-50", value: "text-emerald-800", label: "text-emerald-600" },
  warning:  { card: "border-amber-200  bg-amber-50",   value: "text-amber-800",   label: "text-amber-600"   },
  critical: { card: "border-rose-200   bg-rose-50",    value: "text-rose-800",    label: "text-rose-600"    },
};

const STATUS_DOT: Record<VStatus, string> = {
  normal: "bg-emerald-400", warning: "bg-amber-400", critical: "bg-rose-500 animate-pulse",
};

function VitalCard({ label, value, unit, status, sub }: {
  label: string; value: string; unit: string; status: VStatus; sub: string;
}) {
  const cls = VCARD_CLS[status];
  return (
    <div className={cn("rounded-xl border p-4", cls.card)}>
      <div className="flex items-center justify-between gap-2">
        <p className={cn("text-[11px] font-semibold uppercase tracking-wide", cls.label)}>{label}</p>
        <span className={cn("h-2 w-2 rounded-full", STATUS_DOT[status])} />
      </div>
      <p className={cn("mt-2 text-2xl font-bold tabular-nums leading-none", cls.value)}>
        {value}<span className="ml-1 text-xs font-normal opacity-60">{unit}</span>
      </p>
      <p className={cn("mt-1 text-xs opacity-80", cls.label)}>{sub}</p>
    </div>
  );
}

export function KartuVital({ vital: v, jarak }: { vital: IGDVitalSigns; jarak: string }) {
  const gcs = totalGcs(v);
  return (
    <div className={cn("grid grid-cols-2 sm:grid-cols-3", jarak)}>
      <VitalCard label="Tekanan Darah" unit="mmHg" value={`${v.tdSistolik}/${v.tdDiastolik}`} status={tdStatus(v.tdSistolik, v.tdDiastolik)}
        sub={v.tdSistolik < 90 ? "Hipotensi" : v.tdSistolik > 140 ? "Hipertensi" : "Normal"} />
      <VitalCard label="Nadi" unit="×/mnt" value={String(v.nadi)} status={nadiStatus(v.nadi)}
        sub={v.nadi > 100 ? "Takikardia" : v.nadi < 60 ? "Bradikardia" : "Normal"} />
      <VitalCard label="Respirasi" unit="×/mnt" value={String(v.respirasi)} status={rrStatus(v.respirasi)} sub={v.respirasi > 20 ? "Takipnea" : "Normal"} />
      <VitalCard label="Suhu" unit="°C" value={String(v.suhu)} status={suhuStatus(v.suhu)} sub={v.suhu >= 37.5 ? "Febris" : "Afebris"} />
      <VitalCard label="SpO₂" unit="%" value={String(v.spo2)} status={spo2Status(v.spo2)}
        sub={v.spo2 < 90 ? "Hipoksemia berat" : v.spo2 < 95 ? "Hipoksemia" : "Normal"} />
      <VitalCard label="GCS" unit="/ 15" value={String(gcs)} status={gcsStatus(gcs)} sub={`E${v.gcsEye} V${v.gcsVerbal} M${v.gcsMotor}`} />
    </div>
  );
}
