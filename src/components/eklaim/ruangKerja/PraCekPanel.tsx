"use client";

// Pra-cek ungroupable iDRG (EKL-FR-C3 · C-E2) — dihitung LANGSUNG dari draf koding (belum perlu disimpan),
// supaya koder memperbaiki sebelum grouping. Hasil grouper berawalan 36 = tak bisa di-grouping, final ditolak.
// • Tiap temuan: kode 36… + judul + saran perbaikan + kode koding pemicu (baris yang sama disorot rose di
//   daftar kode). Tanpa temuan → status emerald.
// • `role="status"` pada ringkasan — jumlah temuan diumumkan saat berubah, isi daftar tidak.
// Komponen shadcn: Card · Badge (BadgeNada).

import { useId } from "react";
import { AlertOctagon, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { TemuanPraCek } from "@/lib/eklaim/praCekIdrg";
import { cn } from "@/lib/ui/utils";
import { BadgeNada, KARTU } from "../shared/klaimUi";

export default function PraCekPanel({ temuan, adaDx, className }: { temuan: TemuanPraCek[]; adaDx: boolean; className?: string }) {
  const id = useId();
  const ada = temuan.length > 0;

  return (
    <Card className={cn(KARTU, className)}>
      <section aria-labelledby={id} className="flex flex-col gap-2.5 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-lg",
              ada ? "bg-rose-50 text-rose-700" : adaDx ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500",
            )}
          >
            {ada ? <AlertOctagon className="size-3.5" /> : <ShieldCheck className="size-3.5" />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={id} className="text-xs font-semibold">
              Pra-cek ungroupable
            </h2>
            <p role="status" className={cn("text-[11px] tabular-nums", ada ? "text-rose-800" : "text-muted-foreground")}>
              {!adaDx
                ? "Menunggu diagnosa utama"
                : ada
                  ? `${temuan.length} temuan — hasil grouping akan 36… dan final ditolak`
                  : "Tidak ada temuan pada koding saat ini"}
            </p>
          </div>
        </div>

        {ada && (
          <ul className="flex flex-col gap-2">
            {temuan.map((t) => (
              <li key={t.kode} className="flex flex-col gap-1 rounded-lg bg-rose-50 px-2.5 py-2 text-rose-950">
                <span className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
                  <BadgeNada tone="rose" className="tabular-nums">
                    {t.kode}
                  </BadgeNada>
                  {t.judul}
                </span>
                <span className="text-[11px] leading-relaxed">{t.saran}</span>
                <span className="text-[11px] text-rose-800 tabular-nums">Dipicu: {t.kodeTerkait.join(", ")}</span>
              </li>
            ))}
          </ul>
        )}

        <p className="text-[11px] text-muted-foreground">
          Pemeriksaan lokal (jenis kelamin, umur, prosedur pelengkap). Grouper E-Klaim tetap penentu akhir.
        </p>
      </section>
    </Card>
  );
}
