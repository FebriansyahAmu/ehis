"use client";

// Sheet detail barang (GET /inventory/stock/item): total & nilai lintas lokasi, saldo per lokasi
// (lokasi yang sedang dibuka ditandai), batch urut kedaluwarsa terdekat (FEFO, sisa hari kalender),
// dan pergerakan terakhir dari ledger. Aksi kebijakan & penyesuaian berlaku untuk LOKASI AKTIF.
// `versi` dinaikkan pemanggil sesudah simpan agar detail dimuat ulang.
// Komponen shadcn: Sheet · Button · Badge (BadgeNada) · Skeleton · Alert (GalatSederhana).

import { useEffect, useState, type ReactNode } from "react";
import { Scale, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { UbinAngka } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, Meter } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { getInvItemDetail, type InvItemDetailDTO, type InvStockRowDTO } from "@/lib/api/inventory/stock";
import type { InvMovementRow } from "@/lib/schemas/inventory/dashboard";
import { cn } from "@/lib/ui/utils";
import {
  JENIS_GERAK,
  RENTANG_ED,
  angka,
  fmtTanggal,
  fmtWaktu,
  labelSisa,
  qtyBertanda,
  rentangED,
  rp,
  rpRingkas,
  sisaHari,
} from "../beranda/berandaShared";
import { STATUS_STOK, skalaBilah, statusStok } from "./barangShared";

type Muat = { kunci: string; ok: true; data: InvItemDetailDTO; waktu: number } | { kunci: string; ok: false; pesan: string };

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-[11px] font-medium text-muted-foreground">{judul}</h3>
      {children}
    </section>
  );
}

function Kosong({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-muted-foreground">{children}</p>;
}

export default function DetailBarangSheet({
  row,
  lokasiId,
  versi,
  onClose,
  onKebijakan,
  onSesuaikan,
}: {
  /** Baris yang dibuka (lokasi aktif); null = tertutup. */
  row: InvStockRowDTO | null;
  lokasiId: string;
  versi: number;
  onClose: () => void;
  onKebijakan?: (r: InvStockRowDTO) => void;
  onSesuaikan?: (r: InvStockRowDTO) => void;
}) {
  const [muat, setMuat] = useState<Muat | null>(null);
  const [coba, setCoba] = useState(0);
  const kunci = row ? `${row.itemJenis}:${row.itemId}:${versi}:${coba}` : "";

  useEffect(() => {
    if (!row) return;
    const ac = new AbortController();
    getInvItemDetail(row.itemJenis, row.itemId, ac.signal)
      .then((data) => {
        if (!ac.signal.aborted) setMuat({ kunci, ok: true, data, waktu: Date.now() });
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setMuat({ kunci, ok: false, pesan: pesanGalat(e) });
      });
    return () => ac.abort();
  }, [row, kunci]);

  // Data lama (barang yang sama) tetap tampil selama memuat ulang sesudah simpan.
  const cocok = muat && row && muat.kunci.startsWith(`${row.itemJenis}:${row.itemId}:`) ? muat : null;
  const data = cocok?.ok ? cocok.data : null;
  const galat = cocok && !cocok.ok && cocok.kunci === kunci ? cocok.pesan : null;

  return (
    <Sheet open={row !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent data-accent="emerald" className="w-full gap-0 overflow-y-auto border-0 p-0 text-foreground sm:max-w-md">
        <SheetHeader className="gap-1 p-4 pr-12">
          <SheetDescription className="text-[11px] tabular-nums">
            {row ? `${row.itemJenis === "BMHP" ? "BMHP" : "Obat"} · ${row.kode} · ${row.kategori}` : "Detail barang"}
          </SheetDescription>
          <SheetTitle className="text-sm">{row?.nama ?? "Detail barang"}</SheetTitle>
          {row && (row.isHAM || row.isSteril) && (
            <div className="flex gap-1">
              {row.isHAM && <BadgeNada tone="rose">High alert (HAM)</BadgeNada>}
              {row.isSteril && <BadgeNada tone="teal">Steril</BadgeNada>}
            </div>
          )}
        </SheetHeader>

        <div className="flex flex-col gap-4 px-4 pb-4">
          {galat ? (
            <GalatSederhana judul="Detail barang gagal dimuat" pesan={galat} onUlang={() => setCoba((n) => n + 1)} />
          ) : !data ? (
            <div className="flex flex-col gap-3" aria-hidden="true">
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-16 rounded-xl" />
                ))}
              </div>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 rounded-xl" />
              ))}
            </div>
          ) : (
            <IsiDetail data={data} lokasiId={lokasiId} sekarang={new Date(cocok?.ok ? cocok.waktu : 0)} />
          )}
        </div>

        {row && (onKebijakan || onSesuaikan) && (
          <SheetFooter className="mt-auto flex-row flex-wrap items-center justify-end gap-2 p-4 pt-0">
            <p className="mr-auto text-[11px] text-muted-foreground">Berlaku untuk lokasi yang sedang dibuka</p>
            {onKebijakan && (
              <Button type="button" variant="secondary" size="xs" onClick={() => onKebijakan(row)}>
                <SlidersHorizontal aria-hidden="true" />
                Atur min/ROP/max
              </Button>
            )}
            {onSesuaikan && (
              <Button type="button" size="xs" onClick={() => onSesuaikan(row)}>
                <Scale aria-hidden="true" />
                Penyesuaian stok
              </Button>
            )}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

function IsiDetail({ data, lokasiId, sekarang }: { data: InvItemDetailDTO; lokasiId: string; sekarang: Date }) {
  const total = data.balances.reduce((s, b) => s + b.qty, 0);
  const batch = data.batches.toSorted((a, b) => {
    if (!a.expiryDate) return 1;
    if (!b.expiryDate) return -1;
    return a.expiryDate.localeCompare(b.expiryDate);
  });

  return (
    <>
      <dl className="grid grid-cols-3 gap-2">
        <UbinAngka label="Total stok" nilai={angka(total)} ket={`${data.satuan} · semua lokasi`} />
        <UbinAngka label="Nilai total" nilai={rpRingkas(total * data.hargaSatuan)} ket={rp(total * data.hargaSatuan)} />
        <UbinAngka label="Harga satuan" nilai={rp(data.hargaSatuan)} ket={`per ${data.satuan}`} />
      </dl>

      <Bagian judul="Saldo per lokasi">
        {data.balances.length === 0 ? (
          <Kosong>Belum ada saldo di lokasi mana pun.</Kosong>
        ) : (
          <ul className="flex flex-col gap-1">
            {data.balances.map((b) => {
              const st = STATUS_STOK[statusStok(b)];
              const ini = b.locationId === lokasiId;
              const skala = skalaBilah(b);
              return (
                <li
                  key={b.locationId}
                  className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl px-3 py-2", ini ? "bg-emerald-50/70" : "bg-slate-50")}
                >
                  <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
                    <span className="truncate">{b.locationNama}</span>
                    {ini && <BadgeNada tone="emerald">Lokasi ini</BadgeNada>}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold tabular-nums">{angka(b.qty)}</span>
                    <BadgeNada tone={st.tone} titik>
                      {st.label}
                    </BadgeNada>
                  </span>
                  <Meter value={Math.min(b.qty, skala)} max={skala} tone={st.tone} label={`Stok ${b.locationNama} ${angka(b.qty)}`} />
                  <span className="text-[10.5px] text-muted-foreground tabular-nums">
                    {angka(b.min)} · {angka(b.reorderPoint)} · {b.max > 0 ? angka(b.max) : "—"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {data.balances.length > 0 && <p className="text-[10.5px] text-muted-foreground">Angka kecil: min · ROP · max</p>}
      </Bagian>

      <Bagian judul="Batch · kedaluwarsa terdekat dulu (FEFO)">
        {batch.length === 0 ? (
          <Kosong>Tidak ada batch bersaldo.</Kosong>
        ) : (
          <ul className="flex flex-col">
            {batch.map((b) => {
              const sisa = b.expiryDate ? sisaHari(b.expiryDate, sekarang) : null;
              const tone = sisa === null ? "slate" : sisa > 90 ? "emerald" : RENTANG_ED[rentangED(sisa)].tone;
              return (
                <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-slate-100 py-2 text-xs last:border-b-0">
                  <span className="min-w-0">
                    <span className="block truncate font-medium tabular-nums">{b.batchNo}</span>
                    <span className="block truncate text-[11px] text-muted-foreground tabular-nums">
                      {b.locationNama} · {angka(b.qty)} {data.satuan}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-0.5">
                    <BadgeNada tone={tone}>{sisa === null ? "Tanpa ED" : labelSisa(sisa)}</BadgeNada>
                    {b.expiryDate && (
                      <time dateTime={b.expiryDate} className="text-[10.5px] text-muted-foreground tabular-nums">
                        {fmtTanggal(b.expiryDate)}
                      </time>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Bagian>

      <Bagian judul="Pergerakan terakhir">
        {data.movements.length === 0 ? (
          <Kosong>Belum ada pergerakan.</Kosong>
        ) : (
          <ul className="flex flex-col">
            {data.movements.map((m) => {
              const jenis = (m.jenis in JENIS_GERAK ? m.jenis : "ADJUST") as InvMovementRow["jenis"];
              const j = JENIS_GERAK[jenis];
              return (
                <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-slate-100 py-2 text-xs last:border-b-0">
                  <span className="flex min-w-0 items-center gap-2">
                    <BadgeNada tone={j.tone}>{j.label}</BadgeNada>
                    <span className="truncate text-[11px] text-muted-foreground tabular-nums">{m.refNo ?? "Tanpa dokumen"}</span>
                  </span>
                  <span className="text-right leading-tight">
                    <span className="block font-semibold tabular-nums">{qtyBertanda({ jenis, qty: m.qty })}</span>
                    <time dateTime={m.waktu} className="block text-[10.5px] text-muted-foreground tabular-nums">
                      {fmtWaktu(m.waktu, sekarang)}
                    </time>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Bagian>
    </>
  );
}
