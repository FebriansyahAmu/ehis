// Konstanta tampilan, helper ringkasan, dan primitif form tab Terapi (IGD · RI · RJ).

import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Droplet, Droplets, Wind } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/ui/utils";
import {
  ALAT_O2_INFO, CAIRAN_INFO, FASE_LABEL, GEJALA_LABEL, KOMPONEN_INFO, TARGET_SPO2_INFO, tetesPerMenit,
  type AlatO2, type CaraAlir, type FaseObservasi, type GejalaReaksi, type JenisCatatan, type JenisTerapi,
} from "@/lib/terapi/katalogTerapi";
import type { CatatanTerapiDTO, TerapiDTO } from "@/lib/api/terapi/terapi";

export { SENTUH, UUID_RE, errMsg, fmtDurasi, fmtWaktu, sekarangInput } from "../ventilator/ventilatorUi";
import { SENTUH } from "../ventilator/ventilatorUi";

export const JENIS_UI: Record<JenisTerapi, { label: string; baru: string; Icon: IconComponent; ikon: string; latar: string }> = {
  Cairan: { label: "Cairan infus", baru: "Cairan infus", Icon: Droplets, ikon: "text-sky-700", latar: "bg-sky-50 ring-sky-200" },
  Oksigen: { label: "Terapi oksigen", baru: "Oksigen", Icon: Wind, ikon: "text-teal-700", latar: "bg-teal-50 ring-teal-200" },
  Transfusi: { label: "Transfusi darah", baru: "Transfusi", Icon: Droplet, ikon: "text-orange-700", latar: "bg-orange-50 ring-orange-200" },
};

export const AKSI_LABEL: Record<JenisTerapi, Partial<Record<JenisCatatan, string>>> = {
  Cairan: { Mulai: "Pasang infus", Observasi: "Nilai lokasi", Ubah: "Ganti kolf / kecepatan", Lepas: "Lepas infus" },
  Oksigen: { Mulai: "Mulai oksigen", Observasi: "Catat SpO2", Ubah: "Titrasi", Lepas: "Hentikan oksigen" },
  Transfusi: { Mulai: "Mulai kantong", Observasi: "Observasi TTV", Reaksi: "Laporkan reaksi", Lepas: "Selesai kantong" },
};

const ALIR_LABEL: Record<CaraAlir, string> = { Pompa: "pompa", Makro: "makro 20 tts/ml", Mikro: "mikro 60 tts/ml" };

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const fmtAngka = (v: number) => v.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export function labelAlat(alat: unknown, flow: unknown, fio2: unknown): string {
  const info = ALAT_O2_INFO[alat as AlatO2];
  if (!info) return "—";
  const f = n(flow);
  const fi = n(fio2);
  return [info.label, f !== null ? `${fmtAngka(f)} L/mnt` : null, fi !== null ? `FiO2 ${fi}%` : null].filter(Boolean).join(" · ");
}

export function labelTarget(ins: Record<string, unknown>): string {
  const t = ins.target;
  if (t === "94-98" || t === "88-92") return TARGET_SPO2_INFO[t].label;
  return `${n(ins.targetMin) ?? "?"}–${n(ins.targetMax) ?? "?"}%`;
}

/** Ringkasan instruksi satu baris (judul kartu) + baris rincian. */
export function ringkasInstruksi(t: TerapiDTO): { judul: string; rinci: string[] } {
  if (t.jenis === "Cairan") {
    const i = t.instruksi;
    const nama = i.cairan === "Lainnya" ? (i.cairanLain ?? "Cairan lain") : CAIRAN_INFO[i.cairan].label;
    const tpm = tetesPerMenit(i.mlPerJam, i.alir);
    return {
      judul: `${nama} ${i.volumeMl} ml × ${i.jumlahKolf} kolf`,
      rinci: [
        `${fmtAngka(i.mlPerJam)} ml/jam${tpm !== null ? ` (${tpm} tts/mnt, ${ALIR_LABEL[i.alir]})` : " (pompa)"}`,
        `Tujuan ${i.tujuan.toLowerCase()} · akses ${i.akses}`,
        ...(i.aditif ? [`Aditif: ${i.aditif}`] : []),
      ],
    };
  }
  if (t.jenis === "Oksigen") {
    const i = t.instruksi;
    return {
      judul: `Target SpO2 ${labelTarget(i)}`,
      rinci: [`Awal: ${labelAlat(i.alat, i.flow, i.fio2)}`, ...(i.titrasi ? [`Titrasi: ${i.titrasi}`] : [])],
    };
  }
  const i = t.instruksi;
  return {
    judul: `${KOMPONEN_INFO[i.komponen].singkat} ${i.jumlahKantong} kantong · ${i.golAbo} ${i.rhesus === "Positif" ? "Rh+" : "Rh−"}`,
    rinci: [
      `${i.menitPerKantong} menit per kantong (maks. 4 jam)`,
      ...(i.labPra ? [`Lab pra: ${i.labPra}`] : []),
      ...(i.premedikasi ? [`Premedikasi: ${i.premedikasi}`] : []),
    ],
  };
}

function ttvSingkat(v: unknown): string | null {
  if (!v || typeof v !== "object") return null;
  const t = v as Record<string, unknown>;
  return [
    n(t.suhu) !== null ? `S ${fmtAngka(n(t.suhu)!)}°` : null,
    n(t.nadi) !== null ? `N ${t.nadi}` : null,
    n(t.sistolik) !== null ? `TD ${t.sistolik}/${t.diastolik}` : null,
    n(t.rr) !== null ? `RR ${t.rr}` : null,
    n(t.spo2) !== null ? `SpO2 ${t.spo2}%` : null,
  ].filter(Boolean).join(" · ");
}

/** Ringkasan isi satu catatan untuk lini waktu. */
export function ringkasCatatan(jenis: JenisTerapi, c: CatatanTerapiDTO): string {
  const d = c.data;
  if (jenis === "Cairan") {
    if (c.jenis === "Mulai") return `Kolf ke-${d.kolfKe} · ${d.lokasi}, ${d.ukuranG} G · ${fmtAngka(n(d.mlPerJam) ?? 0)} ml/jam`;
    if (c.jenis === "Observasi") return `Skor VIP ${d.skorVip}${n(d.mlPerJam) !== null ? ` · ${fmtAngka(n(d.mlPerJam)!)} ml/jam` : ""}`;
    if (c.jenis === "Ubah") return d.aksi === "Ganti_Kolf" ? `Ganti kolf ke-${d.kolfKe} · ${fmtAngka(n(d.mlPerJam) ?? 0)} ml/jam` : `Kecepatan → ${fmtAngka(n(d.mlPerJam) ?? 0)} ml/jam`;
    return `Dilepas: ${String(d.alasan).replaceAll("_", " ").toLowerCase()}${n(d.skorVip) !== null ? ` · VIP ${d.skorVip}` : ""}`;
  }
  if (jenis === "Oksigen") {
    if (c.jenis === "Lepas") return `Dihentikan · SpO2 udara ruang ${d.spo2Udara}%`;
    return `${labelAlat(d.alat, d.flow, d.fio2)} · SpO2 ${d.spo2}%${n(d.rr) !== null ? ` · RR ${d.rr}` : ""}`;
  }
  if (c.jenis === "Mulai") return `Kantong ke-${d.kantongKe} · No. ${d.nomorKantong} · ${d.golAbo} ${d.rhesus === "Positif" ? "Rh+" : "Rh−"} · dicek bersama ${d.pemeriksaKedua} · ${ttvSingkat(d.ttv) ?? ""}`;
  if (c.jenis === "Observasi") return `${FASE_LABEL[d.fase as FaseObservasi] ?? "Observasi"} · ${ttvSingkat(d.ttv) ?? ""}`;
  if (c.jenis === "Reaksi") {
    const g = Array.isArray(d.gejala) ? (d.gejala as GejalaReaksi[]).map((x) => GEJALA_LABEL[x] ?? x).join(", ") : "";
    return `Reaksi: ${g}${typeof d.gejalaLain === "string" && d.gejalaLain ? ` (${d.gejalaLain})` : ""} · transfusi dihentikan`;
  }
  return `Kantong selesai${n(d.volumeMl) !== null ? ` · ${d.volumeMl} ml masuk` : ""} · ${ttvSingkat(d.ttv) ?? ""}`;
}

// ── Primitif form ─────────────────────────────────────────────────────────────

/** "12,5" → 12.5; kosong/tidak sah → undefined. */
export function angka(s: string): number | undefined {
  const t = s.trim().replace(",", ".");
  if (!t) return undefined;
  const v = Number(t);
  return Number.isFinite(v) ? v : undefined;
}

/** Pilihan radio berbentuk tombol kecil (chip) — Radix Item, aksen teal. */
export function Chip({ value, children, disabled, title }: { value: string; children: ReactNode; disabled?: boolean; title?: string }) {
  return (
    <RadioGroupPrimitive.Item
      value={value}
      disabled={disabled}
      title={title}
      className={cn(
        SENTUH,
        "inline-flex h-7 items-center gap-1 rounded-md bg-white px-2.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200 ring-inset transition-colors",
        "hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:opacity-50",
        "data-[state=checked]:bg-teal-50 data-[state=checked]:text-teal-900 data-[state=checked]:ring-2 data-[state=checked]:ring-teal-600",
      )}
    >
      {children}
    </RadioGroupPrimitive.Item>
  );
}

/** Kotak centang bergaya chip — input native (visually hidden) agar keyboard & pembaca layar tetap jalan. */
export function CekChip({ checked, onChange, children, invalid }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; invalid?: boolean }) {
  return (
    <label
      className={cn(
        SENTUH,
        "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md bg-white px-2.5 text-xs font-medium text-slate-700 ring-1 ring-inset transition-colors hover:bg-slate-50",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600",
        checked ? "bg-teal-50 text-teal-900 ring-2 ring-teal-600" : invalid ? "ring-red-300" : "ring-slate-200",
      )}
    >
      <input type="checkbox" className="size-3.5 accent-teal-700" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

/** Label + kontrol + petunjuk/galat. Kontrol menerima id, aria-invalid & aria-describedby lewat render-prop. */
export function Isian({
  id, label, wajib, petunjuk, galat, children, className,
}: {
  id: string;
  label: string;
  wajib?: boolean;
  petunjuk?: ReactNode;
  galat?: string;
  className?: string;
  children: (a: { id: string; "aria-invalid": boolean | undefined; "aria-describedby": string | undefined }) => ReactNode;
}) {
  const desc = galat ? `${id}-galat` : petunjuk ? `${id}-petunjuk` : undefined;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <label htmlFor={id} className="text-xs font-semibold text-slate-700">
        {label}
        {wajib && <span className="text-red-600" aria-hidden="true"> *</span>}
      </label>
      {children({ id, "aria-invalid": galat ? true : undefined, "aria-describedby": desc })}
      {galat ? (
        <p id={`${id}-galat`} className="text-[11px] font-medium text-red-700">{galat}</p>
      ) : petunjuk ? (
        <p id={`${id}-petunjuk`} className="text-[11px] text-slate-500">{petunjuk}</p>
      ) : null}
    </div>
  );
}

/** Kelompok radio chip ber-legend. */
export function GrupChip({ legend, wajib, galat, children, petunjuk }: { legend: string; wajib?: boolean; galat?: string; petunjuk?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="min-w-0" data-galat={galat ? "" : undefined}>
      <legend className="mb-1.5 text-xs font-semibold text-slate-700">
        {legend}
        {wajib && <span className="text-red-600" aria-hidden="true"> *</span>}
      </legend>
      {children}
      {galat ? <p className="mt-1 text-[11px] font-medium text-red-700">{galat}</p> : petunjuk ? <p className="mt-1 text-[11px] text-slate-500">{petunjuk}</p> : null}
    </fieldset>
  );
}

/** Kelas input angka ringkas (text + inputmode, tanpa spinner). */
export const KELAS_ANGKA = "h-8 text-sm tabular-nums";

/** Pindahkan fokus ke isian galat pertama sesudah render galat. */
export function fokusGalat(root: HTMLElement | null) {
  requestAnimationFrame(() => {
    const el = root?.querySelector<HTMLElement>("[aria-invalid='true'], [data-galat] button, [data-galat] input");
    el?.focus();
  });
}
