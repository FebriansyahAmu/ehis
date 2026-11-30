"use client";

// Kartu "Kas hari ini" Beranda Billing:
// • Komposisi pemasukan per metode bayar (GET /billing/payments/summary?date=) — bilah bertumpuk
//   hanya hiasan (aria-hidden); informasinya utuh di daftar legenda (metode · persen · nominal).
// • Counter kasir yang sedang buka (GET /billing/shift → open): kasir, jam buka, total masuk live.
// Komponen shadcn: Card · Button · Separator · Skeleton.

import { useId } from "react";
import Link from "next/link";
import { ArrowUpRight, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { KepalaKartu } from "@/components/bpjs/shared/daftarUi";
import { METODE_CFG, METODE_ORDER } from "@/components/billing/invoice/invoiceShared";
import type { PaymentSummaryDTO } from "@/lib/api/billing/invoice";
import type { ShiftDTO } from "@/lib/api/billing/shift";
import { cn } from "@/lib/ui/utils";
import { GalatSederhana, KARTU } from "./berandaUi";
import { fmtWaktu, komposisiMetode, rp, rpRingkas } from "./berandaBillingShared";

function Kerangka() {
  return (
    <div className="flex flex-col gap-3 px-4" aria-hidden="true">
      <Skeleton className="h-7 w-32" />
      <Skeleton className="h-2 w-full rounded-full" />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-4 w-full" />
      ))}
    </div>
  );
}

function totalShift(s: ShiftDTO): number {
  return METODE_ORDER.reduce((a, m) => a + (s.totalByMetode[m] ?? 0), 0);
}

export default function KartuKas({
  siap,
  summary,
  galatKas,
  shifts,
  galatShift,
  sekarang,
  bolehBukaShift,
  onUlang,
}: {
  siap: boolean;
  summary: PaymentSummaryDTO | null;
  galatKas: string | null;
  shifts: ShiftDTO[];
  galatShift: string | null;
  sekarang: Date;
  bolehBukaShift: boolean;
  onUlang: () => void;
}) {
  const id = useId();
  const potongan = komposisiMetode(summary);
  const bersih = summary ? summary.totalMasuk - summary.totalRefund : 0;

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Kas hari ini" deskripsi="Pemasukan per metode bayar dan counter yang melayani" />

        {!siap ? (
          <Kerangka />
        ) : (
          <>
            {galatKas ? (
              <div className="px-4">
                <GalatSederhana judul="Ringkasan kas gagal dimuat" pesan={galatKas} onUlang={onUlang} />
              </div>
            ) : (
              <div className="flex flex-col gap-3 px-4">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-2xl leading-none font-semibold tracking-tight tabular-nums">{rp(bersih)}</span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    bersih · {summary?.totalTransaksi ?? 0} transaksi
                  </span>
                </p>

                {potongan.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Belum ada pemasukan hari ini.</p>
                ) : (
                  <>
                    <div aria-hidden="true" className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100">
                      {potongan.map((p) => (
                        <span
                          key={p.metode}
                          className={cn("h-full", METODE_CFG[p.metode].dot)}
                          style={{ flexGrow: p.nominal, flexBasis: 0, minWidth: "0.25rem" }}
                        />
                      ))}
                    </div>
                    <ul className="flex flex-col gap-1.5" aria-label="Pemasukan per metode bayar">
                      {potongan.map((p) => (
                        <li key={p.metode} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-2 text-xs">
                          <span aria-hidden="true" className={cn("size-2 rounded-full", METODE_CFG[p.metode].dot)} />
                          <span className="truncate">{METODE_CFG[p.metode].label}</span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {p.persen.toLocaleString("id-ID")}%
                          </span>
                          <span className="min-w-20 text-right font-medium tabular-nums">{rpRingkas(p.nominal)}</span>
                        </li>
                      ))}
                      {summary && summary.totalRefund > 0 && (
                        <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 text-xs text-rose-800">
                          <span aria-hidden="true" className="size-2 rounded-full border border-rose-400" />
                          <span>Refund</span>
                          <span className="min-w-20 text-right font-medium tabular-nums">−{rpRingkas(summary.totalRefund)}</span>
                        </li>
                      )}
                    </ul>
                  </>
                )}
              </div>
            )}

            <Separator className="mx-4 w-auto! bg-slate-100" />

            <div className="flex flex-col gap-1.5 px-4">
              <h3 className="text-[11px] font-medium text-muted-foreground">Counter buka</h3>
              {galatShift ? (
                <GalatSederhana judul="Daftar shift gagal dimuat" pesan={galatShift} onUlang={onUlang} />
              ) : shifts.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Layers aria-hidden="true" className="size-3.5" />
                    Belum ada counter yang buka
                  </p>
                  {bolehBukaShift && (
                    <Button asChild size="xs">
                      <Link href="/ehis-billing/pembayaran">Buka shift</Link>
                    </Button>
                  )}
                </div>
              ) : (
                <ul className="flex flex-col">
                  {shifts.map((s) => (
                    <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-1.5 text-xs">
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 font-medium">
                          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                          <span className="truncate">{s.counter}</span>
                        </span>
                        <span className="block truncate pl-3 text-[11px] text-muted-foreground tabular-nums">
                          {s.kasirNama} · sejak <time dateTime={s.bukaAt}>{fmtWaktu(s.bukaAt, sekarang)}</time>
                        </span>
                      </span>
                      <span className="text-right leading-tight">
                        <span className="block font-medium tabular-nums">{rpRingkas(totalShift(s))}</span>
                        <span className="block text-[11px] text-muted-foreground tabular-nums">{s.totalTransaksi} transaksi</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="-mb-1 flex justify-end px-3">
              <Button asChild variant="ghost" size="xs" className="text-emerald-800 hover:text-emerald-900">
                <Link href="/ehis-billing/pembayaran">
                  Dashboard kasir
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </>
        )}
      </section>
    </Card>
  );
}
