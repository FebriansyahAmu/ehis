"use client";

// Laporan yang sudah ditandatangani (baca saja): kesan didahulukan karena itu yang dicari pembaca, lalu
// temuan dan rincian. Temuan kritis menampilkan bukti pelaporannya. Dipakai di langkah 2 dan di Riwayat.

import { CheckCircle2, Siren } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import type { RadResultDTO } from "@/lib/schemas/rad/radResult";
import { fmtWaktu } from "../radDetail";

export function IsiLaporan({ hasil, className }: { hasil: RadResultDTO; className?: string }) {
  const rinci = [
    { label: "Temuan", isi: hasil.temuan },
    { label: "Saran", isi: hasil.saran ?? "" },
    { label: "Indikasi klinis", isi: hasil.indikasiKlinis },
    { label: "Teknik pemeriksaan", isi: hasil.teknik },
  ].filter((x) => x.isi.trim());
  return (
    <div className={cn("flex flex-col gap-3.5", className)}>
      <section className="rounded-lg bg-teal-50/60 px-3 py-2.5 ring-1 ring-teal-200 ring-inset">
        <h4 className="text-[11px] font-semibold text-teal-900">Kesan</h4>
        <p className="mt-0.5 max-w-[75ch] text-[13px] leading-relaxed font-medium whitespace-pre-wrap text-slate-900">{hasil.kesan || "—"}</p>
      </section>

      {hasil.criticalFindings.length > 0 && (
        <section className="rounded-lg bg-rose-50/70 px-3 py-2.5 ring-1 ring-rose-200 ring-inset">
          <h4 className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-900"><Siren aria-hidden="true" className="size-3.5 text-rose-600" />Temuan kritis</h4>
          <ul className="mt-1 flex flex-col gap-1 text-xs text-rose-950">
            {hasil.criticalFindings.map((f) => (
              <li key={f.id} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{f.kategori}</span>
                <span className="text-[11px] text-rose-900">
                  {f.confirmed
                    ? <><CheckCircle2 aria-hidden="true" className="mr-1 inline size-3 -translate-y-px text-emerald-600" />Dilaporkan{f.metode && ` lewat ${f.metode}`}{f.namaDokter && ` kepada ${f.namaDokter}`}{f.jamLapor && ` pukul ${f.jamLapor}`}{f.pelapor && ` oleh ${f.pelapor}`}</>
                    : "Belum dilaporkan"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {rinci.map((r) => (
        <section key={r.label}>
          <h4 className="text-[11px] font-semibold text-slate-500">{r.label}</h4>
          <p className="mt-0.5 max-w-[75ch] text-[13px] leading-relaxed whitespace-pre-wrap text-slate-800">{r.isi}</p>
        </section>
      ))}

      <p className="border-t border-slate-100 pt-2.5 text-[11px] text-muted-foreground">
        {hasil.validatedAt ? "Ditandatangani" : "Ditulis"} <span className="font-medium text-slate-800">{hasil.validator || hasil.radiolog || "—"}</span> · <time dateTime={hasil.validatedAt ?? hasil.createdAt} className="tabular-nums">{fmtWaktu(hasil.validatedAt ?? hasil.createdAt)}</time>
      </p>
    </div>
  );
}
