"use client";

// Saringan periode kunjungan (diteruskan ke server: waktuKunjungan inklusif per hari kalender
// lokal = zona RS). "Antrean aktif" = tampilan langsung (semua antrean berjalan + selesai terkini,
// diperbarui otomatis). Rentang selalu valid: memilih satu ujung menarik ujung lain bila menyilang.

import { useMemo } from "react";
import { CalendarRange } from "lucide-react";
import { DatePicker } from "@/components/shared/inputs/DatePicker";
import { localYmd } from "@/lib/time/localTime";
import { Segmen } from "./rjUi";

export interface Periode {
  dari: string;
  sampai: string;
}
type Preset = "live" | "hari" | "7" | "bulan" | "rentang";

function presetDari(p: Periode, now: Date): Preset {
  if (!p.dari && !p.sampai) return "live";
  const hari = localYmd(now);
  if (p.sampai !== hari) return "rentang";
  if (p.dari === hari) return "hari";
  const tujuh = new Date(now); tujuh.setDate(tujuh.getDate() - 6);
  if (p.dari === localYmd(tujuh)) return "7";
  if (p.dari === localYmd(new Date(now.getFullYear(), now.getMonth(), 1))) return "bulan";
  return "rentang";
}

export function PeriodeRJ({
  value, onChange, rentangTerbuka, onRentangTerbuka,
}: {
  value: Periode;
  onChange: (p: Periode) => void;
  /** Rentang kustom dipilih walau tanggal belum lengkap (dikendalikan induk). */
  rentangTerbuka: boolean;
  onRentangTerbuka: (b: boolean) => void;
}) {
  const now = useMemo(() => new Date(), []);
  const preset: Preset = rentangTerbuka ? "rentang" : presetDari(value, now);

  function pilih(p: Preset) {
    const hari = localYmd(now);
    onRentangTerbuka(p === "rentang");
    if (p === "live") onChange({ dari: "", sampai: "" });
    else if (p === "hari") onChange({ dari: hari, sampai: hari });
    else if (p === "7") { const d = new Date(now); d.setDate(d.getDate() - 6); onChange({ dari: localYmd(d), sampai: hari }); }
    else if (p === "bulan") onChange({ dari: localYmd(new Date(now.getFullYear(), now.getMonth(), 1)), sampai: hari });
  }

  const onDari = (v: string) => onChange({ dari: v, sampai: v && value.sampai && v > value.sampai ? v : value.sampai });
  const onSampai = (v: string) => onChange({ dari: v && value.dari && v < value.dari ? v : value.dari, sampai: v });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="hidden items-center gap-1.5 text-[11px] font-medium text-slate-500 @xl:flex">
        <CalendarRange aria-hidden="true" className="size-3.5 text-slate-400" /> Periode
      </span>
      <Segmen
        label="Periode kunjungan"
        value={preset}
        onChange={pilih}
        opsi={[
          { value: "live", label: "Antrean aktif" },
          { value: "hari", label: "Hari ini" },
          { value: "7", label: "7 hari" },
          { value: "bulan", label: "Bulan ini" },
          { value: "rentang", label: "Rentang" },
        ]}
      />
      {preset === "rentang" && (
        <div className="flex items-center gap-1.5">
          <DatePicker value={value.dari} onChange={onDari} placeholder="Dari" className="h-8 w-34 text-xs" clearable={false} />
          <span aria-hidden="true" className="text-xs text-slate-400">–</span>
          <DatePicker value={value.sampai} onChange={onSampai} placeholder="Sampai" className="h-8 w-34 text-xs" clearable={false} />
        </div>
      )}
    </div>
  );
}
