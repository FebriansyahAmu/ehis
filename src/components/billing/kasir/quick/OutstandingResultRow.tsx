"use client";

import Link from "next/link";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { OutstandingResult } from "@/lib/billing/outstandingSearch";
import { cn } from "@/lib/ui/utils";
import { fmtRupiah } from "../../invoice/invoiceShared";

const SISA_BESAR = 5_000_000;

export default function OutstandingResultRow({ row, onSelect }: { row: OutstandingResult; onSelect: () => void }) {
  const { pasien, penjamin } = row;

  return (
    <article className="relative flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-white px-3 py-2.5 shadow-xs ring-1 ring-slate-200 transition-shadow hover:ring-amber-400">
      <div className="min-w-0 flex-1 basis-56">
        <h4 className="text-sm font-semibold text-slate-900">
          <button
            type="button"
            onClick={onSelect}
            className="rounded-sm text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {pasien.nama}
          </button>
        </h4>
        <p className="text-xs text-muted-foreground tabular-nums">
          No. RM {pasien.noRM} · {pasien.gender} · {pasien.age} th
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {row.noTagihan} · {row.unit} · {penjamin.nama}
        </p>
      </div>
      <p className="text-right text-xs text-muted-foreground tabular-nums">
        Sisa
        <span className={cn("block text-sm font-bold", row.sisaTagihan > SISA_BESAR ? "text-rose-700" : "text-amber-800")}>
          {fmtRupiah(row.sisaTagihan)}
        </span>
        dari {fmtRupiah(row.total)}
      </p>
      <Button asChild variant="outline" size="xs" className={cn(SENTUH, "z-10 bg-white")}>
        <Link href={`/ehis-billing/tagihan/kunjungan/${row.id}`}>
          Rincian<span className="sr-only"> tagihan {pasien.nama}</span>
        </Link>
      </Button>
    </article>
  );
}
