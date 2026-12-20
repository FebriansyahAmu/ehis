"use client";

// Cetak Label Obat & Etiket Aturan Pakai (Farmasi) — Dialog pratinjau + cetak. Infra cetak global:
// `.print-area` (satu-satunya yang tercetak) + `.no-print`; @page disuntik sesuai kertas terpilih agar
// pas di Thermal 58/80 mm (roll) maupun A4. Etiket: putih = obat dalam · biru = obat luar. Label:
// identitas pasien (SKP 1, dua penanda) + obat + penanda HAM/LASA. Identitas RS dari Profil RS.
// Kotak gulir pratinjau sengaja TIDAK `relative` agar `.print-area` berpatokan ke kotak dialog.

import { useState, type ReactNode } from "react";
import { AlertTriangle, Printer, Scissors } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Segmen } from "@/components/shared/landing/Segmen";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import type { FarmasiOrder, FarmasiOrderItem } from "@/components/farmasi/farmasiShared";

function useRs() {
  const rs = useRsProfil();
  const a = rs.alamat;
  return {
    nama: rs.nama,
    alamat: rs.kop.alamatKop || [a.jalan, a.kota].filter(Boolean).join(", "),
    telp: rs.telp,
  };
}

// ── Konfigurasi kertas ────────────────────────────────────
// `printW` = lebar konten print-area (mm) · `page` = @page size · `margin` = @page margin.
// Lebar mm dipakai langsung di layar (pratinjau sesuai ukuran) maupun saat cetak.

export type PaperSize = "t58" | "t80" | "A4";

const PAPER: Record<PaperSize, {
  label: string;
  printW: string;
  page: string;
  margin: string;
  pad: string;
  thermal: boolean;
}> = {
  t58: { label: "Thermal 58", printW: "54mm",  page: "58mm auto", margin: "2mm",       pad: "px-2 py-2",     thermal: true  },
  t80: { label: "Thermal 80", printW: "76mm",  page: "80mm auto", margin: "2mm",       pad: "px-2.5 py-2.5", thermal: true  },
  A4:  { label: "A4",         printW: "190mm", page: "A4",        margin: "12mm 10mm", pad: "px-9 py-8",     thermal: false },
};

const PAPER_ORDER: PaperSize[] = ["t58", "t80", "A4"];

// ── Dialog pratinjau (generik) ────────────────────────────

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  defaultPaper?: PaperSize;
  children: (paper: PaperSize) => ReactNode;
}

function DokumenCetakModal({ open, onClose, title, subtitle, defaultPaper = "t80", children }: ModalProps) {
  const [paper, setPaper] = useState<PaperSize>(defaultPaper);
  const cfg = PAPER[paper];

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      {open && (
        <DialogContent
          data-accent="emerald"
          className="top-3 right-3 bottom-3 left-3 flex w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 p-0 sm:max-w-none md:top-6 md:right-6 md:bottom-6 md:left-6"
        >
          <style>{`@page { size: ${cfg.page}; margin: ${cfg.margin}; }`}</style>
          <DialogHeader className="no-print flex-row flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2.5 pr-12 text-left">
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-sm">{title}</DialogTitle>
              <DialogDescription className="text-xs">{subtitle}</DialogDescription>
            </div>
            <Segmen<PaperSize>
              label="Ukuran kertas"
              value={paper}
              onChange={setPaper}
              opsi={PAPER_ORDER.map((p) => ({ value: p, label: PAPER[p].label }))}
            />
            <Button size="xs" onClick={() => setTimeout(() => window.print(), 60)}><Printer />Cetak</Button>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-auto bg-slate-100 px-3 py-5">
            <div className={cn("print-area mx-auto max-w-full bg-white shadow-sm ring-1 ring-slate-200", cfg.pad)} style={{ width: cfg.printW }} data-paper={paper}>
              {children(paper)}
            </div>
          </div>

          <p className="no-print border-t border-slate-200 bg-white px-4 py-1.5 text-center text-[11px] text-slate-500">
            Pada dialog cetak browser, pilih ukuran kertas yang sama ({cfg.label}).
          </p>
        </DialogContent>
      )}
    </Dialog>
  );
}

// ── Helpers ───────────────────────────────────────────────

function fmtTanggal(t: string): string {
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? t : d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

/** Obat luar (etiket biru) — topikal/tetes/rektal/inhalasi. Selain itu = obat dalam (putih). */
function isObatLuar(rute?: string): boolean {
  const r = (rute ?? "").toLowerCase();
  return /topikal|kulit|salep|krim|tetes|mata|telinga|hidung|rektal|vagina|supp|inhalasi|nebu|luar/.test(r);
}

function SheetHeader({ judul, thermal }: { judul: string; thermal: boolean }) {
  const RS = useRs();
  if (thermal) {
    return (
      <div className="mb-2 border-b border-dashed border-slate-300 pb-1.5 text-center">
        <p className="text-[11px] font-black leading-tight text-slate-900">{RS.nama}</p>
        <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-sky-700">{judul}</p>
      </div>
    );
  }
  return (
    <div className="mb-4 flex items-end justify-between border-b-2 border-sky-600 pb-2">
      <div>
        <p className="text-base font-black leading-tight text-slate-900">{RS.nama}</p>
        <p className="text-[10px] text-slate-500">{RS.alamat}{RS.telp ? ` · Telp. ${RS.telp}` : ""}</p>
      </div>
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-600">{judul}</p>
    </div>
  );
}

/** Garis gunting antar kartu (hanya mode thermal — petugas potong di roll). */
function CutLine() {
  return (
    <div className="flex items-center gap-1 text-slate-300" aria-hidden>
      <Scissors size={9} className="shrink-0" />
      <span className="flex-1 border-t border-dashed border-slate-300" />
    </div>
  );
}

/** Bungkus daftar kartu: A4 = grid 2 kolom · Thermal = 1 kolom stack + garis gunting. */
function CardList({ thermal, children }: { thermal: boolean; children: ReactNode[] }) {
  if (thermal) {
    return (
      <div className="flex flex-col gap-1.5">
        {children.map((c, i) => (
          <div key={i} className="break-inside-avoid">
            {i > 0 && <div className="pb-1.5"><CutLine /></div>}
            {c}
          </div>
        ))}
      </div>
    );
  }
  return <div className="grid grid-cols-2 gap-3">{children}</div>;
}

// ── Etiket Aturan Pakai (per obat) ────────────────────────

export function EtiketSheet({ order, paper = "A4" }: { order: FarmasiOrder; paper?: PaperSize }) {
  const thermal = PAPER[paper].thermal;
  return (
    <div className="text-slate-900">
      <SheetHeader judul="Etiket Aturan Pakai" thermal={thermal} />
      <CardList thermal={thermal}>
        {order.items.map((it) => <EtiketCard key={it.id} order={order} item={it} thermal={thermal} />)}
      </CardList>
      {!thermal && (
        <p className="mt-4 text-center text-[9px] text-slate-400">
          Putih = obat dalam (oral) · Biru = obat luar · Gunting per kartu untuk ditempel pada kemasan obat.
        </p>
      )}
    </div>
  );
}

function EtiketCard({ order, item, thermal }: { order: FarmasiOrder; item: FarmasiOrderItem; thermal: boolean }) {
  const RS = useRs();
  const luar = isObatLuar(item.rute);
  return (
    <div className={cn(
      "flex flex-col rounded-lg border px-3 py-2.5",
      luar ? "border-sky-300 bg-sky-50" : "border-slate-300 bg-white",
    )}>
      <div className="flex items-start justify-between gap-2 border-b border-dashed border-slate-300 pb-1.5">
        <p className="text-[10px] font-bold text-slate-700">{RS.nama}</p>
        <div className="text-right">
          <p className="tabular-nums text-[9px] text-slate-500">No. {order.noOrder}</p>
          <p className="text-[9px] text-slate-500">{fmtTanggal(order.tanggal)}</p>
        </div>
      </div>

      <p className="mt-1.5 text-[11px]"><span className="text-slate-400">Nama: </span><span className="font-semibold text-slate-800">{order.namaPasien}</span></p>

      <p className={cn("mt-1 font-black leading-tight text-slate-900", thermal ? "text-[16px]" : "text-[15px]")}>{item.signa || item.dosis || "—"}</p>
      {item.aturanPakai && <p className="text-[11px] font-medium text-slate-600">{item.aturanPakai}</p>}

      <p className="mt-1.5 text-[11px] text-slate-700">
        <span className="font-bold">{item.namaObat}</span>
        {item.dosis ? ` · ${item.dosis}` : ""}
        <span className="text-slate-400"> · {item.jumlah} {item.satuanObat ?? "Tab"}</span>
      </p>

      <div className="mt-2 flex items-center justify-between border-t border-dashed border-slate-300 pt-1.5">
        {luar
          ? <span className="rounded bg-sky-600 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-white">Obat Luar</span>
          : <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Obat Dalam</span>}
        <span className="text-[9px] italic text-slate-500">Semoga lekas sembuh</span>
      </div>
    </div>
  );
}

// ── Label Obat (identitas per obat) ───────────────────────

export function LabelSheet({ order, paper = "A4" }: { order: FarmasiOrder; paper?: PaperSize }) {
  const thermal = PAPER[paper].thermal;
  return (
    <div className="text-slate-900">
      <SheetHeader judul="Label Obat" thermal={thermal} />
      <CardList thermal={thermal}>
        {order.items.map((it) => <LabelCard key={it.id} order={order} item={it} />)}
      </CardList>
      {!thermal && (
        <p className="mt-4 text-center text-[9px] text-slate-400">
          Identitas pasien (2 penanda) + obat — SKP 1. Tempel pada wadah/kemasan saat penyiapan.
        </p>
      )}
    </div>
  );
}

function LabelCard({ order, item }: { order: FarmasiOrder; item: FarmasiOrderItem }) {
  const RS = useRs();
  return (
    <div className="flex flex-col rounded-lg border border-slate-300 bg-white px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold text-slate-700">{RS.nama} · {order.unit}</p>
        <p className="text-[9px] text-slate-500">{fmtTanggal(order.tanggal)}</p>
      </div>

      <div className="mt-1.5 flex items-baseline justify-between gap-2 border-y border-slate-100 py-1.5">
        <p className="text-[12px] font-black text-slate-900">{order.namaPasien}</p>
        <p className="tabular-nums text-[10px] text-slate-600">RM: {order.noRM}</p>
      </div>

      <div className="mt-1.5 flex items-end justify-between gap-2">
        <p className="text-[11px] font-bold text-slate-800">
          {item.namaObat}{item.dosis ? <span className="font-normal text-slate-500"> · {item.dosis}</span> : null}
        </p>
        <p className="shrink-0 text-[11px] font-bold tabular-nums text-slate-800">{item.jumlah} {item.satuanObat ?? "Tab"}</p>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="tabular-nums text-[9px] text-slate-400">No. {order.noOrder}</p>
        <div className="flex items-center gap-1">
          {item.isHAM && (
            <span className="inline-flex items-center gap-0.5 rounded bg-rose-600 px-1.5 py-0.5 text-[8px] font-black uppercase text-white">
              <AlertTriangle size={8} /> HAM
            </span>
          )}
          {item.isLASA && (
            <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[8px] font-black uppercase text-amber-900">LASA</span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Modal wrappers ────────────────────────────────────────

export function EtiketCetakModal({ open, onClose, order }: { open: boolean; onClose: () => void; order: FarmasiOrder }) {
  return (
    <DokumenCetakModal
      open={open} onClose={onClose}
      title="Etiket Aturan Pakai"
      subtitle={`Preview · ${order.namaPasien} · ${order.items.length} obat`}
    >
      {(paper) => <EtiketSheet order={order} paper={paper} />}
    </DokumenCetakModal>
  );
}

export function LabelCetakModal({ open, onClose, order }: { open: boolean; onClose: () => void; order: FarmasiOrder }) {
  return (
    <DokumenCetakModal
      open={open} onClose={onClose}
      title="Label Obat"
      subtitle={`Preview · ${order.namaPasien} · ${order.items.length} obat`}
    >
      {(paper) => <LabelSheet order={order} paper={paper} />}
    </DokumenCetakModal>
  );
}
