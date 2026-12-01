"use client";

// Pratinjau cetak berkas kecelakaan — shadcn Dialog layar penuh + lembar A4 (`.print-area`,
// infrastruktur cetak global di globals.css: hanya lembar yang tercetak). KOP + logo dari master
// Profil RS (KopSuratEklaim → useRsProfil), bukan teks "[Nama Rumah Sakit]".
// Potongan lembar: SeksiSurat · BarisSurat (isian kosong = garis titik untuk ditulis tangan,
// bukan teks "Diisi petugas" yang ikut tercetak) · TabelKendaraan · TandaTangan.

import type { ReactNode } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import KopSuratEklaim from "@/components/eklaim/berkas/KopSuratEklaim";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { cn } from "@/lib/ui/utils";
import type { KendaraanItem } from "./kecelakaanTypes";
import { fmtTanggalPanjang, sekarang } from "./kecelakaanWaktu";

export function CetakSuratDialog({
  open, onOpenChange, judul, keterangan, children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  judul: string;
  keterangan: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-accent="emerald"
        className={cn(
          "inset-3 flex w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-xl border-0 bg-slate-100 p-0 sm:max-w-none md:inset-6",
          "print:static print:block print:overflow-visible print:rounded-none print:bg-white print:shadow-none",
        )}
      >
        <header className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
          <div className="min-w-0">
            <DialogTitle className="text-sm font-semibold text-slate-900">{judul}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">{keterangan}</DialogDescription>
          </div>
          <div className="flex items-center gap-1.5">
            <Button type="button" size="xs" onClick={() => window.print()} autoFocus>
              <Printer aria-hidden="true" />
              Cetak / simpan PDF
            </Button>
            <DialogClose asChild>
              <Button type="button" variant="ghost" size="icon-xs" aria-label="Tutup pratinjau">
                <X aria-hidden="true" />
              </Button>
            </DialogClose>
          </div>
        </header>
        <div className="flex-1 overflow-auto px-3 py-5 print:overflow-visible print:p-0">
          <div data-paper="A4" className="print-area mx-auto w-198.5 max-w-full bg-white px-10 py-9 text-slate-900 shadow-sm print:p-0 print:shadow-none">
            {children}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Potongan lembar ──────────────────────────────────────────

export function KepalaSurat({ judul, sub, rujukan }: { judul: string; sub: string; rujukan: string }) {
  return (
    <>
      <KopSuratEklaim />
      <div className="mt-4 text-center">
        <p className="text-sm font-bold tracking-wide uppercase">{judul}</p>
        <p className="mt-0.5 text-[10px] text-slate-600">{sub}</p>
        <p className="mt-1.5 text-[10.5px] tabular-nums">
          Nomor: <span className="inline-block min-w-40 border-b border-dotted border-slate-500">&nbsp;</span>
          <span className="ml-3 text-slate-500">Ref. kunjungan {rujukan}</span>
        </p>
      </div>
    </>
  );
}

export function SeksiSurat({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <section className="mt-4 break-inside-avoid">
      <h2 className="border-b border-slate-800 pb-1 text-[10px] font-bold tracking-wider uppercase">{judul}</h2>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

export function BarisSurat({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="grid grid-cols-[11rem_minmax(0,1fr)] gap-2 py-1 text-[10.5px]">
      <span className="text-slate-600">{label}</span>
      {value ? (
        <span className="whitespace-pre-wrap">{value}</span>
      ) : (
        <span className="self-end border-b border-dotted border-slate-400">
          &nbsp;<span className="sr-only">kosong</span>
        </span>
      )}
    </div>
  );
}

export function UraianSurat({ judul, isi }: { judul: string; isi: string }) {
  return (
    <div className="mt-2 break-inside-avoid">
      <p className="text-[10px] font-semibold text-slate-600">{judul}</p>
      <p className="mt-1 rounded border border-slate-300 p-2.5 text-[10.5px] leading-relaxed whitespace-pre-wrap">
        {isi || <span className="text-slate-400">—</span>}
      </p>
    </div>
  );
}

export function TabelKendaraan({ items }: { items: KendaraanItem[] }) {
  if (items.length === 0) return <p className="py-1 text-[10.5px] text-slate-500">Tidak ada data kendaraan.</p>;
  return (
    <table className="w-full border-collapse text-[10.5px]">
      <thead>
        <tr className="border-b border-slate-400 text-left">
          <th scope="col" className="w-8 py-1 font-semibold">No.</th>
          <th scope="col" className="py-1 font-semibold">Jenis kendaraan</th>
          <th scope="col" className="py-1 font-semibold">No. polisi</th>
          <th scope="col" className="py-1 font-semibold">Peran</th>
        </tr>
      </thead>
      <tbody>
        {items.map((k, i) => (
          <tr key={i} className="border-b border-slate-200">
            <td className="py-1 tabular-nums">{i + 1}</td>
            <td className="py-1">{k.jenis || "—"}</td>
            <td className="py-1 font-semibold tabular-nums">{k.noPol || "—"}</td>
            <td className="py-1">{k.peran}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function TandaTangan({ kiri, kiriKet, kanan }: { kiri: string; kiriKet?: string; kanan: string }) {
  const rs = useRsProfil();
  const kota = rs.alamat.kota || "…………";
  return (
    <div className="mt-8 grid grid-cols-2 gap-10 text-center text-[10.5px] break-inside-avoid">
      <div>
        <p>&nbsp;</p>
        <p>{kiri}</p>
        <div className="mt-16 border-t border-slate-500 pt-1">
          <p className="text-slate-500">(nama jelas)</p>
          {kiriKet && <p className="text-[9.5px] text-slate-500">{kiriKet}</p>}
        </div>
      </div>
      <div>
        <p>
          {kota}, {fmtTanggalPanjang(sekarang().ymd)}
        </p>
        <p>{kanan}</p>
        <div className="mt-16 border-t border-slate-500 pt-1">
          <p className="text-slate-500">(nama jelas)</p>
          <p className="text-[9.5px] text-slate-500">NIP / SIP</p>
        </div>
      </div>
    </div>
  );
}
