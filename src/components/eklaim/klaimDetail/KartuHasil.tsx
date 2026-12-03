"use client";

// Hasil grouping berdampingan: iDRG · INA-CBG · Tarif RS + selisih (C-A04).
// Keduanya hasil resmi E-Klaim; yang DIBAYAR saat ini = tarif INA-CBG (PMK 3/2023), tarif iDRG masih
// informasi (uji coba). Selisih = INA-CBG − tarif RS bruto (negatif = RS menanggung selisih).
// Wadah sempit → ubin bertumpuk (container query).

import type { HasilGroupingRingkasDTO, KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { rp } from "../shared/klaimLabel";
import { BadgeNada } from "../shared/klaimUi";

function Ubin({ judul, catatan, hasil }: { judul: string; catatan: string; hasil: HasilGroupingRingkasDTO | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-slate-50 px-3 py-2.5">
      <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
        {judul}
        {hasil && (hasil.valid ? hasil.final && <BadgeNada tone="emerald">Final</BadgeNada> : <BadgeNada tone="rose">Tak bisa di-grouping</BadgeNada>)}
      </span>
      {hasil ? (
        <>
          <span className={cn("text-sm font-semibold tabular-nums", !hasil.valid && "text-rose-800")}>{hasil.kode}</span>
          <span className="line-clamp-2 text-[11px] text-muted-foreground">{hasil.deskripsi}</span>
          <span className="mt-auto pt-1 text-xs font-medium tabular-nums">{hasil.valid ? rp(hasil.tarif) : "—"}</span>
        </>
      ) : (
        <span className="text-xs text-muted-foreground">Belum di-grouping</span>
      )}
      <span className="text-[10px] text-muted-foreground">{catatan}</span>
    </div>
  );
}

export default function KartuHasil({ klaim }: { klaim: KlaimDetailDTO }) {
  const dibayar = klaim.inacbg?.valid ? klaim.inacbg.tarif : null;
  const selisih = dibayar !== null ? dibayar - klaim.tarifRsBruto : null;
  const persen = selisih !== null && klaim.tarifRsBruto > 0 ? Math.round((selisih / klaim.tarifRsBruto) * 1000) / 10 : null;

  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-2 @lg:grid-cols-3">
        <Ubin judul="iDRG" catatan="Tarif informasi (uji coba iDRG)" hasil={klaim.idrg} />
        <Ubin judul="INA-CBG" catatan="Tarif yang dibayar saat ini" hasil={klaim.inacbg} />
        <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-slate-50 px-3 py-2.5">
          <span className="text-[11px] text-muted-foreground">Tarif RS (bruto)</span>
          <span className="text-sm font-semibold tabular-nums">{rp(klaim.tarifRsBruto)}</span>
          <span className="text-[11px] text-muted-foreground">
            {klaim.tarifRs.invoiceFinal ? "Invoice Final" : "Invoice masih Draft — bisa berubah"}
          </span>
          {selisih !== null ? (
            <span className={cn("mt-auto pt-1 text-xs font-medium tabular-nums", selisih < 0 ? "text-rose-800" : "text-emerald-800")}>
              {selisih < 0 ? "−" : "+"}
              {rp(Math.abs(selisih))}
              {persen !== null && ` (${persen > 0 ? "+" : ""}${persen.toLocaleString("id-ID")}%)`}
            </span>
          ) : (
            <span className="mt-auto pt-1 text-xs text-muted-foreground">Selisih muncul sesudah grouping INA-CBG</span>
          )}
          <span className="text-[10px] text-muted-foreground">Selisih = tarif INA-CBG − tarif RS</span>
        </div>
      </div>
    </div>
  );
}
