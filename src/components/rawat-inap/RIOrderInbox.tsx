"use client";

import {
  AlertTriangle, ArrowLeftRight, Ban, CheckCircle2, Clock, Inbox, Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/ui/utils";
import { RI_PENJAMIN_LABEL, fmtTglJam, inisial, relatif } from "./riLandingShared";
import type { RIOrder } from "./riLandingAdapter";
import { KelasChip, SENTUH } from "./riUi";

export type { RIOrder } from "./riLandingAdapter";

const KELAS_LABEL: Record<string, string> = {
  VIP: "VIP", Kelas_1: "Kelas 1", Kelas_2: "Kelas 2", Kelas_3: "Kelas 3", ICU: "ICU", HCU: "HCU", Isolasi: "Isolasi",
};

export function RIOrderInbox({
  orders, onTerima, onBatalkan, menerima, id,
}: {
  orders: RIOrder[];
  onTerima: (o: RIOrder) => void;
  onBatalkan: (id: string) => void;
  menerima: string | null;
  id?: string;
}) {
  return (
    <section id={id} tabIndex={-1} aria-labelledby="order-ri" className="@container scroll-mt-4 rounded-xl bg-amber-50/70 shadow-xs ring-1 ring-amber-200/80 outline-none">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pt-3.5 pb-3">
        <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
          <Inbox className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h2 id="order-ri" className="text-sm font-semibold text-amber-950">
            Order masuk <span className="tabular-nums">({orders.length})</span>
          </h2>
          <p className="text-xs text-amber-900/75">Sudah didaftarkan admisi dan bed direservasi — terima untuk memulai perawatan.</p>
        </div>
      </header>

      <ul className="grid grid-cols-1 gap-2.5 px-3 pb-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {orders.map((o) => (
          <li key={o.id}>
            <KartuOrder
              order={o}
              memproses={menerima === o.id}
              terkunci={menerima !== null}
              onTerima={() => onTerima(o)}
              onBatalkan={() => onBatalkan(o.id)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Avatar({ nama }: { nama: string }) {
  return (
    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-emerald-800">
      {inisial(nama)}
    </span>
  );
}

function KartuOrder({
  order, memproses, terkunci, onTerima, onBatalkan,
}: {
  order: RIOrder;
  memproses: boolean;
  terkunci: boolean;
  onTerima: () => void;
  onBatalkan: () => void;
}) {
  const hak = order.kelasHak ? KELAS_LABEL[order.kelasHak] ?? order.kelasHak : null;

  return (
    <article aria-labelledby={`order-${order.id}`} className="flex h-full flex-col rounded-xl bg-white shadow-xs">
      <header className="flex items-start gap-2.5 px-3.5 pt-3">
        <Avatar nama={order.name} />
        <div className="min-w-0 flex-1">
          <h3 id={`order-${order.id}`} className="truncate text-[13px] font-semibold text-slate-900">{order.name}</h3>
          <p className="text-[11px] text-slate-500 tabular-nums">
            RM {order.noRM} · {order.gender === "L" ? "L" : "P"} · {order.age} th
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-amber-800 tabular-nums" title={fmtTglJam(order.admitDate)}>
          <Clock aria-hidden="true" className="size-3" />
          {relatif(order.admitDate)}
        </span>
      </header>

      <div className="flex flex-wrap items-center gap-1.5 px-3.5 pt-2">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-1.5 py-0.5">
          <KelasChip kelas={order.kelas} />
          <span className="text-[11px] text-slate-500">· {order.ruangan}</span>
        </span>
        {order.titipan && (
          <Badge className="h-5 gap-1 bg-amber-100 px-1.5 text-[10px] font-medium text-amber-800" title={hak ? `Tagihan mengikuti hak ${hak}` : "Pasien titipan"}>
            <ArrowLeftRight aria-hidden="true" /> Titipan{hak ? ` · hak ${hak}` : ""}
          </Badge>
        )}
      </div>

      <dl className="grid flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 px-3.5 py-2.5 text-[11px]">
        <dt className="text-slate-500">Bed</dt>
        <dd className="truncate font-medium text-slate-800 tabular-nums">
          {order.bedKode ?? (
            <span className="inline-flex items-center gap-1 text-amber-800">
              <AlertTriangle aria-hidden="true" className="size-3" /> Belum direservasi
            </span>
          )}
        </dd>
        <dt className="text-slate-500">DPJP</dt>
        <dd className="truncate text-slate-800">{order.dpjp}</dd>
        <dt className="text-slate-500">Penjamin</dt>
        <dd className="truncate text-slate-800">
          {RI_PENJAMIN_LABEL[order.penjamin]}
          {order.sepNoSep && <span className="text-slate-500 tabular-nums"> · SEP {order.sepNoSep}</span>}
        </dd>
      </dl>

      <footer className="flex items-center justify-end gap-1.5 border-t border-slate-100 px-3 py-2">
        <Button
          variant="ghost"
          size="xs"
          disabled={terkunci}
          onClick={onBatalkan}
          className={cn(SENTUH, "text-red-700 hover:bg-red-50 hover:text-red-800")}
        >
          <Ban aria-hidden="true" />
          Batalkan<span className="sr-only"> order {order.name}</span>
        </Button>
        <Button
          size="xs"
          disabled={terkunci}
          onClick={onTerima}
          title={order.bedKode ? `Terima dan tempati bed ${order.bedKode}` : "Bed belum direservasi — pasien tetap diterima, alokasi bed menyusul"}
          className={SENTUH}
        >
          {memproses ? <Loader2 aria-hidden="true" className="animate-spin" /> : <CheckCircle2 aria-hidden="true" />}
          {memproses ? "Memproses…" : "Terima order"}
          <span className="sr-only"> {order.name}</span>
        </Button>
      </footer>
    </article>
  );
}

