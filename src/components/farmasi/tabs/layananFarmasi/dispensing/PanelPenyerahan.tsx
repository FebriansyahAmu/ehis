"use client";

// Panel penyerahan (lengket di wadah lebar): syarat yang bisa diklik → fokus ke isian kurang,
// apoteker = akun login, tombol Serahkan. Penyerahan mengurangi stok depo & menutup resep, jadi
// dikonfirmasi lewat dialog berisi daftar obat sebelum dikirim.

import { Loader2, PackageCheck, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import type { FarmasiOrder } from "@/components/farmasi/farmasiShared";
import { PenandaObat, SyaratBaris, satuan } from "../layananShared";

export interface SyaratSerah {
  key: string;
  label: string;
  ok: boolean;
  keterangan?: string;
  /** Tidak memblokir penyerahan. */
  opsional?: boolean;
  onPilih?: () => void;
}

export default function PanelPenyerahan({
  prefix, order, syarat, galat, apoteker, edukasiKurang,
  konfirmasi, onKonfirmasi, sibuk, onSerahkan, onKirim,
}: {
  prefix: string;
  order: FarmasiOrder;
  syarat: SyaratSerah[];
  galat: boolean;
  apoteker: string;
  edukasiKurang: boolean;
  konfirmasi: boolean;
  onKonfirmasi: (v: boolean) => void;
  sibuk: boolean;
  /** Validasi → buka dialog konfirmasi. */
  onSerahkan: () => void;
  /** Kirim sesudah dikonfirmasi. */
  onKirim: () => void;
}) {
  const lengkap = syarat.every((s) => s.ok || s.opsional);
  return (
    <section aria-labelledby={`${prefix}-serah`} className="rounded-xl border border-slate-200 bg-white @4xl:sticky @4xl:top-4">
      <header className="border-b border-slate-100 px-4 py-3">
        <h3 id={`${prefix}-serah`} className="text-sm font-semibold text-slate-900">Penyerahan obat</h3>
        <p className="mt-0.5 text-xs text-slate-500">Serahkan setelah semua obat diperiksa.</p>
      </header>
      <div className="space-y-4 p-4">
        <ul className="-mx-1.5">
          {syarat.map((s) => (
            <SyaratBaris key={s.key} ok={s.ok} keterangan={s.keterangan} onPilih={s.onPilih}>{s.label}</SyaratBaris>
          ))}
        </ul>
        {galat && !lengkap && (
          <p role="alert" className="rounded-md bg-amber-50 px-2 py-1.5 text-[11px] text-amber-900">
            Lengkapi pemeriksaan yang masih kosong sebelum menyerahkan obat.
          </p>
        )}
        {lengkap && edukasiKurang && (
          <p className="rounded-md bg-sky-50 px-2 py-1.5 text-[11px] text-sky-900">
            Edukasi belum semua dicatat — lengkapi bila sudah disampaikan.
          </p>
        )}
        <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <UserCheck aria-hidden="true" className="size-3.5" />
          Diserahkan oleh <span className="font-medium text-slate-700">{apoteker || "akun login"}</span>
        </p>
        <Button type="button" size="xs" className="w-full" disabled={sibuk} onClick={onSerahkan}>
          <PackageCheck />Serahkan obat
        </Button>
      </div>

      <Dialog open={konfirmasi} onOpenChange={(v) => !sibuk && onKonfirmasi(v)}>
        <DialogContent data-accent="emerald" className="sm:max-w-md" showCloseButton={!sibuk}>
          <DialogHeader>
            <DialogTitle className="text-base">Serahkan {order.items.length} obat?</DialogTitle>
            <DialogDescription className="text-xs">
              Stok depo berkurang dan resep {order.noOrder} ditandai diserahkan kepada {order.namaPasien}.
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-60 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
            {order.items.map((it) => (
              <li key={it.id} className="flex items-start justify-between gap-2 rounded-md px-2 py-1">
                <span className="min-w-0">
                  <span className="block text-xs font-medium text-slate-900">{it.namaObat}</span>
                  <PenandaObat item={it} className="mt-0.5" />
                </span>
                <span className="shrink-0 text-xs font-semibold text-slate-900 tabular-nums">{it.jumlah} {satuan(it)}</span>
              </li>
            ))}
          </ul>
          <DialogFooter className="gap-2 sm:gap-2">
            <DialogClose asChild>
              <Button type="button" size="xs" variant="outline" disabled={sibuk}>Periksa lagi</Button>
            </DialogClose>
            <Button type="button" size="xs" disabled={sibuk} onClick={onKirim}>
              {sibuk ? <Loader2 className="animate-spin" /> : <PackageCheck />}
              {sibuk ? "Menyimpan…" : "Ya, serahkan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
