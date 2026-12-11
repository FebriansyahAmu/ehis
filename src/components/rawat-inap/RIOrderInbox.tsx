"use client";

// Order masuk Rawat Inap — pasien yang sudah DIDAFTARKAN admisi (SPRI, status Registered) dan
// bed-nya DIRESERVASI, tapi belum diterima bangsal. Disorot amber (menunggu tindakan). Aksi:
// "Terima order" (receive: Reserved→Occupied → pasien pindah ke census) dan "Batalkan" lewat
// dialog konfirmasi (Registered→Cancelled + reservasi bed dilepas).
// Komponen shadcn: Button · Badge · Dialog.

import { useState } from "react";
import {
  AlertTriangle, ArrowLeftRight, Ban, CheckCircle2, Clock, Inbox, Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/ui/utils";
import { RI_PENJAMIN_LABEL, fmtTglJam, inisial, relatif } from "./riLandingShared";
import type { RIOrder } from "./riLandingAdapter";
import { KelasChip, SENTUH } from "./riUi";

export type { RIOrder } from "./riLandingAdapter";

/** Aksi yang sedang berjalan (spinner per tombol). */
export type RIOrderBusy = { id: string; action: "receive" | "cancel" } | null;

const KELAS_LABEL: Record<string, string> = {
  VIP: "VIP", Kelas_1: "Kelas 1", Kelas_2: "Kelas 2", Kelas_3: "Kelas 3", ICU: "ICU", HCU: "HCU", Isolasi: "Isolasi",
};

export function RIOrderInbox({
  orders, onTerima, onBatalkan, busy, id,
}: {
  orders: RIOrder[];
  onTerima: (o: RIOrder) => void;
  onBatalkan: (o: RIOrder) => Promise<void>;
  busy: RIOrderBusy;
  id?: string;
}) {
  const [target, setTarget] = useState<RIOrder | null>(null);
  const batalBerjalan = target !== null && busy?.id === target.id && busy.action === "cancel";

  async function konfirmasiBatal() {
    if (!target) return;
    await onBatalkan(target); // induk: transisi + toast + muat ulang (tidak melempar)
    setTarget(null);
  }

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
              busyAction={busy?.id === o.id ? busy.action : null}
              terkunci={busy !== null && busy.id !== o.id}
              onTerima={() => onTerima(o)}
              onBatalkan={() => setTarget(o)}
            />
          </li>
        ))}
      </ul>

      <Dialog open={target !== null} onOpenChange={(buka) => { if (!buka && !batalBerjalan) setTarget(null); }}>
        <DialogContent
          data-accent="emerald"
          showCloseButton={!batalBerjalan}
          onEscapeKeyDown={(e) => { if (batalBerjalan) e.preventDefault(); }}
          onInteractOutside={(e) => { if (batalBerjalan) e.preventDefault(); }}
          className="gap-3 p-5 sm:max-w-md"
        >
          {target && (
            <>
              <DialogHeader className="gap-1 text-left">
                <DialogTitle className="text-sm font-semibold">Batalkan order rawat inap?</DialogTitle>
                <DialogDescription className="text-xs">
                  Pendaftaran rawat inap dibatalkan
                  {target.bedKode ? <> dan bed <span className="font-medium text-slate-900 tabular-nums">{target.bedKode}</span> kembali tersedia</> : " (belum ada bed yang direservasi)"}.
                  Daftarkan ulang dari Admisi bila diperlukan.
                </DialogDescription>
              </DialogHeader>
              <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-2.5">
                <Avatar nama={target.name} />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-900">{target.name}</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">RM {target.noRM} · {target.noKunjungan}</p>
                </div>
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" size="xs" autoFocus disabled={batalBerjalan} onClick={() => setTarget(null)}>
                  Tidak, kembali
                </Button>
                <Button
                  size="xs"
                  disabled={batalBerjalan}
                  onClick={konfirmasiBatal}
                  className="bg-red-600 text-white hover:bg-red-700"
                >
                  {batalBerjalan ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Ban aria-hidden="true" />}
                  {batalBerjalan ? "Membatalkan…" : "Ya, batalkan order"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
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
  order, busyAction, terkunci, onTerima, onBatalkan,
}: {
  order: RIOrder;
  busyAction: "receive" | "cancel" | null;
  terkunci: boolean;
  onTerima: () => void;
  onBatalkan: () => void;
}) {
  const nonaktif = busyAction !== null || terkunci;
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
          disabled={nonaktif}
          onClick={onBatalkan}
          className={cn(SENTUH, "text-red-700 hover:bg-red-50 hover:text-red-800")}
        >
          {busyAction === "cancel" ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Ban aria-hidden="true" />}
          Batalkan<span className="sr-only"> order {order.name}</span>
        </Button>
        <Button
          size="xs"
          disabled={nonaktif}
          onClick={onTerima}
          title={order.bedKode ? `Terima dan tempati bed ${order.bedKode}` : "Bed belum direservasi — pasien tetap diterima, alokasi bed menyusul"}
          className={SENTUH}
        >
          {busyAction === "receive" ? <Loader2 aria-hidden="true" className="animate-spin" /> : <CheckCircle2 aria-hidden="true" />}
          {busyAction === "receive" ? "Memproses…" : "Terima order"}
          <span className="sr-only"> {order.name}</span>
        </Button>
      </footer>
    </article>
  );
}

