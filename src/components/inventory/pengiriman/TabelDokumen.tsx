"use client";

// Tabel dokumen Pengiriman: Penerimaan (GRN) & Transfer. Nomor dokumen = tombol pembuka panel
// detail (aria-haspopup="dialog"); klik area baris lain juga membuka (peningkat mouse — keyboard
// memakai tombolnya). Draf diberi penanda titik amber agar yang menunggu posting cepat terlihat.
// Wadah sempit (container query @max-3xl): header disembunyikan, baris jadi kartu berlabel.
// Potongan tabel (kerangka, sel, nomor dokumen, klik baris) diekspor untuk tabel Distribusi.
// Komponen shadcn: Badge (BadgeNada).

import { useId, type MouseEvent, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import type { GoodsReceiptDTO } from "@/lib/schemas/inventory/receipt";
import type { StockTransferDTO } from "@/lib/schemas/inventory/transfer";
import { cn } from "@/lib/ui/utils";
import { angka, fmtTanggal, rp } from "../beranda/berandaShared";
import { STATUS_DOK, masihDraf, nilaiPenerimaan, ringkasBaris, type DocStatus } from "./pengirimanShared";

export const SEL = cn(
  "border-b border-slate-100 px-3 py-2.5 align-middle group-last:border-b-0",
  "@max-3xl:border-0 @max-3xl:p-0 @max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:text-[11px] @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);
export const TH = "border-b border-slate-100 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground";
export const BARIS = cn(
  "group cursor-pointer transition-colors hover:bg-slate-50/80",
  "@max-3xl:grid @max-3xl:grid-cols-2 @max-3xl:gap-x-3 @max-3xl:gap-y-2.5 @max-3xl:rounded-xl @max-3xl:bg-slate-50 @max-3xl:p-3",
);

export function Kerangka({ caption, kolom, children }: { caption: string; kolom: readonly { label: string; kanan?: boolean }[]; children: ReactNode }) {
  const id = useId();
  return (
    <div className="@container">
      <div
        role="region"
        tabIndex={0}
        aria-labelledby={`${id}-caption`}
        className="relative max-h-[min(40rem,70dvh)] overflow-auto rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-xs @max-3xl:block">
          <caption id={`${id}-caption`} className="sr-only">
            {caption}
          </caption>
          <thead className="sticky top-0 z-10 bg-white @max-3xl:hidden">
            <tr>
              {kolom.map((k) => (
                <th key={k.label} scope="col" className={cn(TH, k.kanan && "text-right")}>
                  {k.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">{children}</tbody>
        </table>
      </div>
    </div>
  );
}

export function NoDokumen({ no, status, onBuka }: { no: string; status: DocStatus; onBuka: () => void }) {
  return (
    <span className="flex items-center gap-1.5">
      {masihDraf(status) && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-amber-500" />}
      <button
        type="button"
        onClick={onBuka}
        aria-haspopup="dialog"
        className="rounded-sm text-xs font-semibold whitespace-nowrap tabular-nums outline-none hover:text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
      >
        {no}
      </button>
    </span>
  );
}

export const klikBaris = (buka: () => void) => (e: MouseEvent<HTMLTableRowElement>) => {
  if ((e.target as HTMLElement).closest("a, button")) return;
  buka();
};

function Status({ s }: { s: DocStatus }) {
  const st = STATUS_DOK[s];
  return (
    <BadgeNada tone={st.tone} titik>
      {st.label}
    </BadgeNada>
  );
}

function Barang({ lines }: { lines: readonly { qty: number }[] }) {
  const r = ringkasBaris(lines);
  return (
    <span className="whitespace-nowrap tabular-nums">
      {angka(r.baris)} barang <span className="text-muted-foreground">· {angka(r.unit)} unit</span>
    </span>
  );
}

const KOLOM_PENERIMAAN = [
  { label: "No. penerimaan" },
  { label: "Tanggal" },
  { label: "Rekanan" },
  { label: "Tujuan" },
  { label: "Barang" },
  { label: "Nilai", kanan: true },
  { label: "Status" },
] as const;

export function TabelPenerimaan({ rows, caption, onBuka }: { rows: readonly GoodsReceiptDTO[]; caption: string; onBuka: (id: string) => void }) {
  return (
    <Kerangka caption={caption} kolom={KOLOM_PENERIMAAN}>
      {rows.map((r) => (
        <tr key={r.id} onClick={klikBaris(() => onBuka(r.id))} className={BARIS}>
          <th scope="row" className={cn(SEL, "font-normal @max-3xl:col-span-2 @max-3xl:before:hidden")}>
            <NoDokumen no={r.noDokumen} status={r.status} onBuka={() => onBuka(r.id)} />
          </th>
          <td data-label="Tanggal" className={cn(SEL, "whitespace-nowrap tabular-nums")}>
            <time dateTime={r.tanggal}>{fmtTanggal(r.tanggal)}</time>
          </td>
          <td data-label="Rekanan" className={SEL}>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{r.vendorNama}</span>
              {r.noSuratJalan && <span className="truncate text-[11px] text-muted-foreground tabular-nums">SJ {r.noSuratJalan}</span>}
            </span>
          </td>
          <td data-label="Tujuan" className={cn(SEL, "text-muted-foreground")}>
            {r.toLocationNama}
          </td>
          <td data-label="Barang" className={SEL}>
            <Barang lines={r.lines} />
          </td>
          <td data-label="Nilai" className={cn(SEL, "text-right whitespace-nowrap tabular-nums @max-3xl:text-left")}>
            {rp(nilaiPenerimaan(r))}
          </td>
          <td data-label="Status" className={SEL}>
            <Status s={r.status} />
          </td>
        </tr>
      ))}
    </Kerangka>
  );
}

const KOLOM_TRANSFER = [{ label: "No. transfer" }, { label: "Tanggal" }, { label: "Rute" }, { label: "Barang" }, { label: "Petugas" }, { label: "Status" }] as const;

export function TabelTransfer({ rows, caption, onBuka }: { rows: readonly StockTransferDTO[]; caption: string; onBuka: (id: string) => void }) {
  return (
    <Kerangka caption={caption} kolom={KOLOM_TRANSFER}>
      {rows.map((t) => (
        <tr key={t.id} onClick={klikBaris(() => onBuka(t.id))} className={BARIS}>
          <th scope="row" className={cn(SEL, "font-normal @max-3xl:col-span-2 @max-3xl:before:hidden")}>
            <NoDokumen no={t.noDokumen} status={t.status} onBuka={() => onBuka(t.id)} />
          </th>
          <td data-label="Tanggal" className={cn(SEL, "whitespace-nowrap tabular-nums")}>
            <time dateTime={t.tanggal}>{fmtTanggal(t.tanggal)}</time>
          </td>
          <td data-label="Rute" className={cn(SEL, "@max-3xl:col-span-2")}>
            <span className="inline-flex flex-wrap items-center gap-1">
              <span className="font-medium">{t.fromLocationNama}</span>
              <ArrowRight role="img" aria-label="ke" className="size-3 text-muted-foreground" />
              <span className="font-medium">{t.toLocationNama}</span>
            </span>
          </td>
          <td data-label="Barang" className={SEL}>
            <Barang lines={t.lines} />
          </td>
          <td data-label="Petugas" className={cn(SEL, "text-muted-foreground")}>
            {t.petugas}
          </td>
          <td data-label="Status" className={SEL}>
            <Status s={t.status} />
          </td>
        </tr>
      ))}
    </Kerangka>
  );
}
