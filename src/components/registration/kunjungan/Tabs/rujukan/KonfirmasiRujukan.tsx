"use client";

// Dialog konfirmasi tab Surat Rujukan (shadcn Dialog) — satu pintu untuk semua aksi yang mengubah
// data: tautkan rujukan masuk / kontrol pasca ranap ke SEP, samakan diagnosa SEP, catat rujukan
// internal. Isi = ringkasan baris + catatan dampak (apa yang berubah di SEP). Saat menyimpan:
// Esc / klik luar / tutup dinonaktifkan; gagal → pesan di dialog, dialog tetap terbuka.
// Fokus awal ke tombol aksi (petugas baru saja menekan "Pakai…" — dialog = tinjauan terakhir).
// Dipakai juga tab Data Kecelakaan (sinkron jaminan ke SEP · buang perubahan).

import { useState, type ReactNode } from "react";
import { Check, Link2, TriangleAlert, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";

export interface PermintaanKonfirmasi {
  judul: string;
  deskripsi: string;
  baris: readonly (readonly [string, ReactNode])[];
  /** Apa yang akan berubah (mis. diagnosa awal SEP diganti). */
  dampak?: ReactNode;
  /** amber = ada yang diganti/ditimpa; emerald = penautan biasa. */
  nada?: "emerald" | "amber";
  labelAksi: string;
  /** Ikon tombol aksi (bawaan: Link2) & teks selama berjalan (bawaan: "Menyimpan…"). */
  ikonAksi?: LucideIcon;
  labelSibuk?: string;
  /** Dijalankan saat dikonfirmasi; melempar Error berisi pesan siap tampil bila gagal. */
  jalankan: () => Promise<void>;
  /** Dipanggil sesudah berhasil (mis. toast). */
  sesudah?: () => void;
}

export function KonfirmasiRujukan({ permintaan, onTutup }: { permintaan: PermintaanKonfirmasi | null; onTutup: () => void }) {
  const [terakhir, setTerakhir] = useState(permintaan);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  // Permintaan baru → reset (render-time); isi terakhir dipertahankan selama animasi tutup.
  if (permintaan && permintaan !== terakhir) {
    setTerakhir(permintaan);
    setSibuk(false);
    setGalat(null);
  }
  const p = permintaan ?? terakhir;

  async function konfirmasi() {
    if (!p || sibuk) return;
    setSibuk(true);
    setGalat(null);
    try {
      await p.jalankan();
      p.sesudah?.();
      onTutup();
    } catch (e) {
      setGalat(e instanceof Error && e.message ? e.message : "Gagal menyimpan. Coba lagi.");
    } finally {
      setSibuk(false);
    }
  }

  const amber = p?.nada === "amber";
  const Ikon = amber ? TriangleAlert : Link2;
  const IkonAksi = p?.ikonAksi ?? Link2;

  return (
    <Dialog open={permintaan !== null} onOpenChange={(o) => !o && !sibuk && onTutup()}>
      <DialogContent
        data-accent="emerald"
        showCloseButton={!sibuk}
        onEscapeKeyDown={(e) => sibuk && e.preventDefault()}
        onInteractOutside={(e) => sibuk && e.preventDefault()}
        className="max-h-[calc(100dvh-2rem)] max-w-md gap-4 overflow-y-auto overscroll-contain border-0 p-5 sm:max-w-md"
      >
        {p && (
          <>
            <DialogHeader className="gap-1.5 text-left">
              <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
                <span
                  aria-hidden="true"
                  className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", amber ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700")}
                >
                  <Ikon className="size-3.5" />
                </span>
                {p.judul}
              </DialogTitle>
              <DialogDescription className="text-xs/relaxed">{p.deskripsi}</DialogDescription>
            </DialogHeader>

            {p.baris.length > 0 && (
              <dl className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-xl bg-slate-50 p-3 text-xs">
                {p.baris.map(([label, nilai]) => (
                  <div key={label} className="contents">
                    <dt className="text-[11px] text-muted-foreground">{label}</dt>
                    <dd className="min-w-0 font-medium wrap-break-word tabular-nums">{nilai}</dd>
                  </div>
                ))}
              </dl>
            )}

            {p.dampak && (
              <div
                role="note"
                className={cn(
                  "flex items-start gap-2 rounded-xl px-3 py-2.5 text-[11.5px]/relaxed",
                  amber ? "bg-amber-50 text-amber-950" : "bg-emerald-50 text-emerald-950",
                )}
              >
                {amber ? (
                  <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-700" />
                ) : (
                  <Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-emerald-700" />
                )}
                <div className="min-w-0">{p.dampak}</div>
              </div>
            )}

            {galat && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-[11.5px] text-rose-900">
                {galat}
              </p>
            )}

            <DialogFooter className="flex-row justify-end gap-2">
              <Button type="button" variant="ghost" size="xs" onClick={onTutup} disabled={sibuk}>
                Batal
              </Button>
              <Button type="button" size="xs" onClick={konfirmasi} aria-disabled={sibuk} autoFocus className="aria-disabled:cursor-wait aria-disabled:opacity-70">
                {sibuk ? <Spinner aria-hidden="true" className="size-3" /> : <IkonAksi aria-hidden="true" />}
                {sibuk ? (p.labelSibuk ?? "Menyimpan…") : p.labelAksi}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
