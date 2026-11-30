"use client";

// Tabel stok Daftar Barang.
// • Semantik: caption (nama aksesibel wilayah gulir), th scope=col, nama barang = row header.
// • Urut: tombol DI DALAM th; aria-sort hanya pada kolom aktif; label tombol tetap nama kolom.
//   Pengumuman hasil urut lewat satu role="status" milik halaman (bukan aria-live di tabel).
//   React memindahkan <tr> yang sama (key stabil) — fokus & isi baris tidak dibangun ulang.
// • Wadah sempit (container query @max-3xl): header disembunyikan, baris jadi kartu bertumpuk dengan
//   label per sel dari data-label (::before); bilah tombol urut tampil sebagai gantinya.
// • Nama barang = tombol pembuka detail; klik di area baris lain juga membuka (hanya peningkat
//   mouse — keyboard memakai tombol nama). Aksi atur kebijakan & penyesuaian = tombol ikon + tooltip.
// Komponen shadcn: Button · Tooltip · Badge (BadgeNada).

import { useId, type MouseEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Pill, Scale, SlidersHorizontal, Syringe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { BadgeNada, Meter } from "@/components/bpjs/shared/vclaimUi";
import type { InvStockRowDTO } from "@/lib/api/inventory/stock";
import { cn } from "@/lib/ui/utils";
import { angka, rpRingkas } from "../beranda/berandaShared";
import {
  LABEL_KOLOM,
  STATUS_STOK,
  kunciBaris,
  skalaBilah,
  statusStok,
  type KolomUrut,
  type Urutan,
} from "./barangShared";

const SEL = cn(
  "border-b border-slate-100 px-3 py-2.5 align-middle group-last:border-b-0",
  "@max-3xl:border-0 @max-3xl:p-0 @max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:text-[11px] @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);
const TH = "border-b border-slate-100 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground";
const KOLOM_URUT: readonly KolomUrut[] = ["nama", "qty", "status", "nilai"];

export interface AksiBarang {
  onDetail: (r: InvStockRowDTO) => void;
  /** undefined = tak berizin (inventory.barang:update) → tombol disembunyikan. */
  onKebijakan?: (r: InvStockRowDTO) => void;
  /** undefined = tak berizin (inventory.opname:create). */
  onSesuaikan?: (r: InvStockRowDTO) => void;
}

function IkonUrut({ aktif, arah }: { aktif: boolean; arah: Urutan["arah"] }) {
  const Ikon = !aktif ? ArrowUpDown : arah === "ascending" ? ArrowUp : ArrowDown;
  return <Ikon aria-hidden="true" className={cn("size-3", !aktif && "opacity-40")} />;
}

function KepalaUrut({ kolom, urutan, onUrut, kanan }: { kolom: KolomUrut; urutan: Urutan; onUrut: (k: KolomUrut) => void; kanan?: boolean }) {
  const aktif = urutan.kolom === kolom;
  return (
    <th scope="col" aria-sort={aktif ? urutan.arah : undefined} className={cn(TH, "p-0", kanan && "text-right")}>
      <button
        type="button"
        onClick={() => onUrut(kolom)}
        className={cn(
          "inline-flex min-h-8 w-full items-center gap-1 px-3 py-2 outline-none hover:text-foreground focus-visible:rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600",
          kanan && "justify-end",
          aktif && "text-foreground",
        )}
      >
        {LABEL_KOLOM[kolom]}
        <IkonUrut aktif={aktif} arah={urutan.arah} />
      </button>
    </th>
  );
}

export default function TabelBarang({
  rows,
  caption,
  urutan,
  onUrut,
  aksi,
}: {
  rows: InvStockRowDTO[];
  caption: string;
  urutan: Urutan;
  onUrut: (k: KolomUrut) => void;
  aksi: AksiBarang;
}) {
  const id = useId();
  const adaAksi = Boolean(aksi.onKebijakan || aksi.onSesuaikan);

  return (
    <TooltipProvider delayDuration={300}>
      <div className="@container flex flex-col gap-2">
        {/* Pengganti header saat mode kartu (header tabel disembunyikan di wadah sempit). */}
        <div role="group" aria-label="Urutkan daftar barang" className="flex flex-wrap items-center gap-1 px-1 @3xl:hidden">
          <span className="mr-1 text-[11px] text-muted-foreground">Urutkan:</span>
          {KOLOM_URUT.map((k) => {
            const aktif = urutan.kolom === k;
            return (
              <Button
                key={k}
                type="button"
                variant="ghost"
                size="xs"
                aria-pressed={aktif}
                onClick={() => onUrut(k)}
                className="h-7 text-[11px] text-muted-foreground aria-pressed:bg-emerald-50 aria-pressed:text-emerald-800"
              >
                {LABEL_KOLOM[k]}
                {aktif && <span className="sr-only">{urutan.arah === "ascending" ? ", naik" : ", turun"}</span>}
                <IkonUrut aktif={aktif} arah={urutan.arah} />
              </Button>
            );
          })}
        </div>

        <div
          role="region"
          tabIndex={0}
          aria-labelledby={`${id}-caption`}
          className="relative max-h-[min(42rem,70dvh)] overflow-auto rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          <table className="w-full border-separate border-spacing-0 text-left text-xs @max-3xl:block">
            <caption id={`${id}-caption`} className="sr-only">
              {caption}
            </caption>
            <thead className="sticky top-0 z-10 bg-white @max-3xl:hidden">
              <tr>
                <KepalaUrut kolom="nama" urutan={urutan} onUrut={onUrut} />
                <th scope="col" className={TH}>
                  Kategori
                </th>
                <KepalaUrut kolom="qty" urutan={urutan} onUrut={onUrut} kanan />
                <KepalaUrut kolom="status" urutan={urutan} onUrut={onUrut} />
                <KepalaUrut kolom="nilai" urutan={urutan} onUrut={onUrut} kanan />
                <th scope="col" className={cn(TH, "text-right")}>
                  Min · ROP · Max
                </th>
                {adaAksi && (
                  <th scope="col" className={cn(TH, "text-right")}>
                    <span className="sr-only">Aksi</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">
              {rows.map((r) => (
                <Baris key={kunciBaris(r)} r={r} aksi={aksi} adaAksi={adaAksi} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </TooltipProvider>
  );
}

function Baris({ r, aksi, adaAksi }: { r: InvStockRowDTO; aksi: AksiBarang; adaAksi: boolean }) {
  const status = statusStok(r);
  const st = STATUS_STOK[status];
  const Ikon = r.itemJenis === "BMHP" ? Syringe : Pill;
  const skala = skalaBilah(r);

  // Peningkat mouse: klik area baris (bukan tombol/tautan) membuka detail.
  const klikBaris = (e: MouseEvent<HTMLTableRowElement>) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    aksi.onDetail(r);
  };

  return (
    <tr
      onClick={klikBaris}
      className={cn(
        "group cursor-pointer transition-colors hover:bg-slate-50/80",
        "@max-3xl:grid @max-3xl:grid-cols-2 @max-3xl:gap-x-3 @max-3xl:gap-y-2.5 @max-3xl:rounded-xl @max-3xl:bg-slate-50 @max-3xl:p-3",
      )}
    >
      <th scope="row" className={cn(SEL, "font-normal @max-3xl:col-span-2 @max-3xl:before:hidden")}>
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              r.itemJenis === "BMHP" ? "bg-teal-50 text-teal-700" : "bg-emerald-50 text-emerald-700",
            )}
          >
            <Ikon className="size-4" />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <button
              type="button"
              onClick={() => aksi.onDetail(r)}
              className="truncate text-left text-xs font-semibold outline-none hover:text-emerald-800 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              {r.nama}
            </button>
            <span className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
              <span className="sr-only">{r.itemJenis === "BMHP" ? "BMHP" : "Obat"}, kode </span>
              {r.kode}
              {r.isHAM && <BadgeNada tone="rose">HAM</BadgeNada>}
              {r.isSteril && <BadgeNada tone="teal">Steril</BadgeNada>}
            </span>
          </span>
        </span>
      </th>
      <td data-label="Kategori" className={cn(SEL, "text-muted-foreground")}>
        {r.kategori}
      </td>
      <td data-label="Stok" className={cn(SEL, "text-right @max-3xl:text-left")}>
        <span className="block text-sm leading-tight font-semibold tabular-nums">
          {angka(r.qty)} <span className="text-[10.5px] font-normal text-muted-foreground">{r.satuan}</span>
        </span>
        <Meter
          value={Math.min(r.qty, skala)}
          max={skala}
          tone={st.tone}
          label={`Stok ${angka(r.qty)}${r.max > 0 ? ` dari maksimum ${angka(r.max)}` : ""}`}
          className="mt-1 ml-auto w-24 @max-3xl:ml-0"
        />
        {r.qtyReserved > 0 && (
          <span className="mt-0.5 block text-[10.5px] text-amber-800 tabular-nums">{angka(r.qtyReserved)} dipesan</span>
        )}
      </td>
      <td data-label="Status" className={SEL}>
        <BadgeNada tone={st.tone} titik>
          {st.label}
        </BadgeNada>
      </td>
      <td data-label="Nilai" className={cn(SEL, "text-right whitespace-nowrap tabular-nums @max-3xl:text-left")}>
        {rpRingkas(r.qty * r.hargaSatuan)}
      </td>
      <td data-label="Min · ROP · Max" className={cn(SEL, "text-right whitespace-nowrap text-muted-foreground tabular-nums @max-3xl:text-left")}>
        {angka(r.min)} · <span className="font-medium text-foreground">{angka(r.reorderPoint)}</span> · {r.max > 0 ? angka(r.max) : "—"}
      </td>
      {adaAksi && (
        <td className={cn(SEL, "text-right whitespace-nowrap @max-3xl:col-span-2 @max-3xl:before:hidden")}>
          <span className="inline-flex gap-1">
            {aksi.onKebijakan && (
              <TombolIkon label="Atur min, ROP, dan max" nama={r.nama} onClick={() => aksi.onKebijakan?.(r)}>
                <SlidersHorizontal aria-hidden="true" />
              </TombolIkon>
            )}
            {aksi.onSesuaikan && (
              <TombolIkon label="Penyesuaian stok" nama={r.nama} onClick={() => aksi.onSesuaikan?.(r)}>
                <Scale aria-hidden="true" />
              </TombolIkon>
            )}
          </span>
        </td>
      )}
    </tr>
  );
}

function TombolIkon({ label, nama, onClick, children }: { label: string; nama: string; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs" onClick={onClick} aria-label={`${label} — ${nama}`} className="text-muted-foreground hover:text-emerald-800">
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" className="text-[11px]">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
