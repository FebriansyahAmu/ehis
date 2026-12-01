"use client";

// Kartu "Pergerakan terkini" Beranda Inventory: mutasi stok terbaru lintas item dari ledger
// (StockMovement) — jenis (masuk/keluar/transfer/penyesuaian/opname), dokumen sumber, arah lokasi
// asal → tujuan, petugas, dan jumlah bertanda. Hanya baca (ledger immutable), tanpa aksi per baris.
// Komponen shadcn: Card · Item · Skeleton · Empty (KosongData).

import { useId } from "react";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  ClipboardCheck,
  History,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { BADGE } from "@/components/bpjs/shared/badge";
import type { InvMovementRow } from "@/lib/schemas/inventory/dashboard";
import { cn } from "@/lib/ui/utils";
import { JENIS_GERAK, fmtWaktu, labelDokumen, qtyBertanda } from "./berandaShared";

const IKON: Record<InvMovementRow["jenis"], LucideIcon> = {
  IN: ArrowDownToLine,
  OUT: ArrowUpFromLine,
  TRANSFER: ArrowLeftRight,
  ADJUST: SlidersHorizontal,
  OPNAME: ClipboardCheck,
};

function Kerangka() {
  return (
    <ul className="flex flex-col gap-1 px-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="flex items-center gap-3 py-2">
          <Skeleton className="size-8 rounded-lg" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-2.5 w-44" />
          </div>
          <Skeleton className="h-4 w-12" />
        </li>
      ))}
    </ul>
  );
}

/** "Gudang Pusat → Depo IGD" / "ke Depo IGD" / "dari Depo IGD" sesuai lokasi yang ada. */
function arah(m: InvMovementRow): string | null {
  if (m.dari && m.ke) return `${m.dari} → ${m.ke}`;
  if (m.ke) return `ke ${m.ke}`;
  if (m.dari) return m.jenis === "OUT" ? `dari ${m.dari}` : m.dari;
  return null;
}

export default function KartuPergerakan({ siap, rows, sekarang }: { siap: boolean; rows: InvMovementRow[]; sekarang: Date }) {
  const id = useId();

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Pergerakan terkini" deskripsi="Mutasi stok terakhir dari ledger, lintas lokasi" />

        {!siap ? (
          <Kerangka />
        ) : rows.length === 0 ? (
          <KosongData ikon={History} judul="Belum ada pergerakan" deskripsi="Penerimaan, transfer, distribusi, dan opname yang diposting muncul di sini." />
        ) : (
          <ul className="flex flex-col px-2">
            {rows.map((m) => {
              const j = JENIS_GERAK[m.jenis];
              const Ikon = IKON[m.jenis];
              const dok = labelDokumen(m.refType);
              const lokasi = arah(m);
              return (
                <li key={m.id}>
                  <Item size="sm" className="flex-nowrap gap-3 rounded-xl px-2 py-2">
                    <span aria-hidden="true" className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", BADGE[j.tone])}>
                      <Ikon className="size-4" />
                    </span>
                    <ItemContent className="min-w-0 gap-0.5">
                      <ItemTitle className="w-full min-w-0 text-xs font-semibold">
                        <span className="sr-only">{j.label}: </span>
                        <span className="truncate">{m.nama}</span>
                      </ItemTitle>
                      <ItemDescription className="line-clamp-1 text-[11px] tabular-nums">
                        {[dok && m.refNo ? `${dok} ${m.refNo}` : (dok ?? m.refNo), lokasi, m.petugas].filter(Boolean).join(" · ")}
                      </ItemDescription>
                    </ItemContent>
                    <span className="flex shrink-0 flex-col items-end leading-tight">
                      <span
                        className={cn(
                          "text-xs font-semibold tabular-nums",
                          m.jenis === "IN" && "text-emerald-800",
                          m.jenis === "OUT" && "text-rose-800",
                        )}
                      >
                        {qtyBertanda(m)} <span className="text-[10.5px] font-normal text-muted-foreground">{m.satuan}</span>
                      </span>
                      <time dateTime={m.waktu} className="text-[10.5px] text-muted-foreground tabular-nums">
                        {fmtWaktu(m.waktu, sekarang)}
                      </time>
                    </span>
                  </Item>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Card>
  );
}
