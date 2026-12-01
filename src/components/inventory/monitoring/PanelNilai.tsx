"use client";

// Panel "Nilai & perputaran" Monitoring Stok:
// • Nilai stok per lokasi (saldo × harga satuan master) dengan porsi terhadap total + jumlah
//   peringatan per lokasi; tombol peringatan membuka tab Pesan ulang / Kedaluwarsa dengan lingkup
//   lokasi itu (fokus pindah ke tab yang terpilih — tombolnya ikut tersembunyi).
// • Barang paling bergerak: Σ keluar + transfer dalam periode server (`moversHari`), semua lokasi,
//   dengan jumlah transaksi dan saldo kini lintas lokasi.
// Komponen shadcn: Card · Button · Badge (BadgeNada) · Skeleton · Empty.

import { useId } from "react";
import { AlertTriangle, CalendarClock, CircleCheck, MapPin, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KepalaKartu, KerangkaDaftar, KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, Meter } from "@/components/bpjs/shared/vclaimUi";
import type { InvMoverRow } from "@/lib/schemas/inventory/dashboard";
import { cn } from "@/lib/ui/utils";
import { angka, rp } from "../beranda/berandaShared";
import { SEMUA } from "./monitoringShared";

export interface LokasiNilai {
  locationId: string;
  locationNama: string;
  nilai: number;
  /** Baris perlu pesan ulang (habis = bagian yang stoknya 0). */
  pesan: number;
  habis: number;
  /** Batch ED ≤ 120 hari (lewat = bagian yang sudah lewat). */
  ed: number;
  lewat: number;
}

const PERSEN = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });

export default function PanelNilai({
  siap,
  lokasi,
  total,
  lingkup,
  movers,
  moversHari,
  onBuka,
}: {
  siap: boolean;
  lokasi: readonly LokasiNilai[];
  total: number;
  lingkup: string;
  movers: readonly InvMoverRow[];
  moversHari: number;
  onBuka: (tampil: "pesan" | "ed", locationId: string) => void;
}) {
  const id = useId();
  const puncak = Math.max(1, ...movers.map((m) => m.qty));

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card className={KARTU}>
        <section aria-labelledby={`${id}-nilai`} className="flex flex-col gap-3 py-4">
          <KepalaKartu judulId={`${id}-nilai`} judul="Nilai stok per lokasi" deskripsi="Saldo × harga satuan master, porsi terhadap total semua lokasi" />
          {!siap ? (
            <div className="px-4">
              <KerangkaDaftar baris={4} tinggi="h-14" />
            </div>
          ) : lokasi.length === 0 ? (
            <KosongData ikon={Wallet} judul="Belum ada stok tercatat" deskripsi="Nilai muncul setelah penerimaan barang diposting ke lokasi farmasi." />
          ) : (
            <>
              <ul className="flex flex-col gap-1 px-2">
                {lokasi.map((l) => {
                  const terpilih = lingkup === l.locationId;
                  const porsi = total > 0 ? l.nilai / total : 0;
                  return (
                    <li
                      key={l.locationId}
                      className={cn(
                        "flex flex-col gap-2 rounded-xl px-2.5 py-2.5 transition-colors",
                        terpilih ? "bg-emerald-50/70" : lingkup !== SEMUA && "opacity-70",
                      )}
                    >
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-xs font-semibold">
                          <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                          <span className="truncate">{l.locationNama}</span>
                          {terpilih && <BadgeNada tone="emerald">Lingkup aktif</BadgeNada>}
                        </span>
                        <span className="text-xs font-semibold tabular-nums">{rp(l.nilai)}</span>
                        <span className="w-12 text-right text-[11px] text-muted-foreground tabular-nums">{PERSEN.format(porsi)}</span>
                      </div>
                      <Meter value={l.nilai} max={Math.max(1, total)} tone="emerald" label={`Porsi nilai ${l.locationNama}: ${PERSEN.format(porsi)}`} />
                      <div className="flex flex-wrap items-center gap-1">
                        {l.pesan === 0 && l.ed === 0 ? (
                          <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                            <CircleCheck aria-hidden="true" className="size-3.5 text-emerald-600" />
                            Tanpa peringatan
                          </span>
                        ) : (
                          <>
                            {l.pesan > 0 && (
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => onBuka("pesan", l.locationId)}
                                className={cn("h-6 px-1.5 text-[11px]", l.habis > 0 ? "text-rose-800 hover:text-rose-900" : "text-amber-800 hover:text-amber-900")}
                              >
                                <AlertTriangle aria-hidden="true" />
                                <span className="tabular-nums">{angka(l.pesan)}</span> perlu pesan ulang
                                {l.habis > 0 && <span className="tabular-nums">({angka(l.habis)} habis)</span>}
                                <span className="sr-only"> di {l.locationNama}</span>
                              </Button>
                            )}
                            {l.ed > 0 && (
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => onBuka("ed", l.locationId)}
                                className={cn("h-6 px-1.5 text-[11px]", l.lewat > 0 ? "text-rose-800 hover:text-rose-900" : "text-amber-800 hover:text-amber-900")}
                              >
                                <CalendarClock aria-hidden="true" />
                                <span className="tabular-nums">{angka(l.ed)}</span> batch akan kedaluwarsa
                                {l.lewat > 0 && <span className="tabular-nums">({angka(l.lewat)} lewat)</span>}
                                <span className="sr-only"> di {l.locationNama}</span>
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <dl className="mx-4 flex items-baseline justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                <dt className="text-muted-foreground">Total {angka(lokasi.length)} lokasi</dt>
                <dd className="font-semibold tabular-nums">{rp(total)}</dd>
              </dl>
            </>
          )}
        </section>
      </Card>

      <Card className={KARTU}>
        <section aria-labelledby={`${id}-gerak`} className="flex flex-col gap-3 py-4">
          <KepalaKartu
            judulId={`${id}-gerak`}
            judul="Paling banyak bergerak"
            deskripsi={`Jumlah keluar + transfer ${moversHari} hari terakhir, semua lokasi${lingkup !== SEMUA ? " (tidak tersaring lingkup)" : ""}`}
          />
          {!siap ? (
            <div className="px-4">
              <KerangkaDaftar baris={5} tinggi="h-12" />
            </div>
          ) : movers.length === 0 ? (
            <KosongData ikon={TrendingUp} judul={`Belum ada pergerakan ${moversHari} hari terakhir`} deskripsi="Transfer, distribusi, dan pengeluaran barang akan terhitung di sini." />
          ) : (
            <ol className="flex flex-col px-2">
              {movers.map((m, i) => (
                <li key={`${m.itemJenis}:${m.itemId}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-2.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-7 items-center justify-center rounded-lg text-[11px] font-semibold tabular-nums",
                      i < 3 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600",
                    )}
                  >
                    {i + 1}
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="truncate text-xs font-semibold">
                      <span className="sr-only">Peringkat {i + 1}: </span>
                      {m.nama}
                    </p>
                    <Meter value={m.qty} max={puncak} tone="sky" label={`${m.nama}: ${m.qty} ${m.satuan} bergerak`} className="max-w-56" />
                    <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                      {m.kode ? `${m.kode} · ` : ""}
                      {m.kategori} · {angka(m.transaksi)} transaksi
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-xs font-semibold whitespace-nowrap tabular-nums">
                      {angka(m.qty)} <span className="font-normal text-muted-foreground">{m.satuan}</span>
                    </span>
                    {m.stok <= 0 ? (
                      <BadgeNada tone="rose">Stok habis</BadgeNada>
                    ) : (
                      <span className="text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">Sisa {angka(m.stok)}</span>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </Card>
    </div>
  );
}
