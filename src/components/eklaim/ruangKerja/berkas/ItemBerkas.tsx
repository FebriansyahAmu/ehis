"use client";

// Satu berkas klaim (C-A26): jenis + sumber, nama, ukuran, versi, penarik/pengunggah, status TTE, dan KETERANGAN
// yang bisa diubah di tempat (Simpan · Esc batal · Ctrl/⌘+Enter simpan). Berkas RME yang datanya berubah sesudah
// ditarik disorot amber. Galat simpan tampil di bawah isian (isian tidak hilang).
// Komponen shadcn: Button · Textarea · Spinner · DropdownMenu.

import { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Download, Eye, MoreHorizontal, Pencil, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { BATAS_KETERANGAN_BERKAS, type BerkasDTO } from "@/lib/schemas/eklaim/berkas";
import { cn } from "@/lib/ui/utils";
import { waktu, waktuRelatif } from "../../shared/klaimLabel";
import { JENIS_INFO, SUMBER_INFO, ukuran } from "./berkasLabel";

export interface AksiBerkas {
  lihat: (b: BerkasDTO) => void;
  unduh: (b: BerkasDTO) => Promise<void>;
  /** Null = berhasil; string = pesan galat untuk pengguna. */
  simpanKeterangan: (b: BerkasDTO, keterangan: string | null) => Promise<string | null>;
  hapus: (b: BerkasDTO) => void;
}

export default function ItemBerkas({ berkas: b, izinUbah, izinHapus, aksi }: { berkas: BerkasDTO; izinUbah: boolean; izinHapus: boolean; aksi: AksiBerkas }) {
  const id = useId();
  const info = JENIS_INFO[b.jenis];
  const [ubah, setUbah] = useState(false);
  const [teks, setTeks] = useState(b.keterangan ?? "");
  const [proses, setProses] = useState(false);
  const [mengunduh, setMengunduh] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const tombolUbahRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (ubah) areaRef.current?.focus();
  }, [ubah]);

  const mulai = () => {
    setTeks(b.keterangan ?? "");
    setGalat(null);
    setUbah(true);
  };
  const batal = () => {
    setUbah(false);
    setGalat(null);
    window.requestAnimationFrame(() => tombolUbahRef.current?.focus());
  };
  const simpan = async () => {
    if (proses) return;
    const v = teks.trim();
    if (v.length > BATAS_KETERANGAN_BERKAS) {
      setGalat(`Keterangan maksimal ${BATAS_KETERANGAN_BERKAS} karakter — kurangi ${v.length - BATAS_KETERANGAN_BERKAS} karakter.`);
      areaRef.current?.focus();
      return;
    }
    if (v === (b.keterangan ?? "")) return batal();
    setProses(true);
    const g = await aksi.simpanKeterangan(b, v || null);
    setProses(false);
    if (g) setGalat(g);
    else batal();
  };
  const unduh = async () => {
    if (mengunduh) return;
    setMengunduh(true);
    await aksi.unduh(b);
    setMengunduh(false);
  };

  const kini = Date.now();
  const oleh = b.diperbaruiOleh ?? b.dibuatOleh;

  return (
    <li
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-xl border bg-white px-3 py-2.5 transition-colors",
        b.berubahDiRme ? "border-amber-200 bg-amber-50/30" : "border-slate-200",
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
          <info.Ikon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-xs font-semibold">{info.label}</p>
            <span className={cn("rounded px-1.5 py-px text-[10px] font-medium", SUMBER_INFO[b.sumber].nada)}>{SUMBER_INFO[b.sumber].label}</span>
            {b.versi > 1 && <span className="text-[10px] text-muted-foreground tabular-nums">v{b.versi}</span>}
            {b.tteStatus === "ber_tte" && (
              <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-700">
                <ShieldCheck aria-hidden="true" className="size-3" />
                TTE DPJP
              </span>
            )}
            {b.tteStatus === "tanpa_tte" && (
              <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-800">
                <ShieldAlert aria-hidden="true" className="size-3" />
                Belum TTE
              </span>
            )}
          </div>
          <p className="truncate text-[11px] text-muted-foreground" title={b.namaFile}>
            {b.namaFile} <span className="tabular-nums">· {ukuran(b.ukuran)}</span>
          </p>
          <p className="text-[10px] text-muted-foreground">
            {b.sumber === "unggahan" ? "Diunggah" : "Ditarik"} <time dateTime={b.diperbaruiAt} title={waktu(b.diperbaruiAt)}>{waktuRelatif(b.diperbaruiAt, kini)}</time> oleh {oleh}
            {b.sumberRingkas && <> · {b.sumberRingkas}</>}
          </p>
          {b.berubahDiRme && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-amber-900">
              <AlertTriangle aria-hidden="true" className="size-3 text-amber-600" />
              Data di rekam medis berubah sesudah ditarik — tarik ulang dari bagian Dokumen RME.
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button type="button" size="xs" variant="ghost" onClick={() => aksi.lihat(b)} aria-label={`Lihat ${info.label}`}>
            <Eye aria-hidden="true" />
            <span className="hidden @md:inline">Lihat</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" size="icon-xs" variant="ghost" aria-label={`Aksi lain untuk ${info.label}`}>
                {mengunduh ? <Spinner className="size-3" aria-hidden="true" /> : <MoreHorizontal aria-hidden="true" />}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" data-accent="teal" className="min-w-44 text-xs">
              <DropdownMenuItem onSelect={() => void unduh()} className="text-xs">
                <Download aria-hidden="true" />
                Unduh
              </DropdownMenuItem>
              {izinUbah && (
                <DropdownMenuItem onSelect={mulai} className="text-xs">
                  <Pencil aria-hidden="true" />
                  {b.keterangan ? "Ubah keterangan" : "Tambah keterangan"}
                </DropdownMenuItem>
              )}
              {izinHapus && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => aksi.hapus(b)} variant="destructive" className="text-xs">
                    <Trash2 aria-hidden="true" />
                    Hapus berkas
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {ubah ? (
        <div className="flex flex-col gap-1.5 sm:pl-11">
          <label htmlFor={`${id}-ket`} className="sr-only">
            Keterangan {info.label}
          </label>
          <Textarea
            ref={areaRef}
            id={`${id}-ket`}
            value={teks}
            onChange={(e) => {
              setTeks(e.target.value);
              if (galat) setGalat(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                batal();
              } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void simpan();
              }
            }}
            rows={2}
            placeholder="Jelaskan isi berkas untuk verifikator"
            aria-invalid={galat ? true : undefined}
            aria-describedby={`${id}-ket-bantu${galat ? ` ${id}-ket-galat` : ""}`}
            className="min-h-14 text-xs"
          />
          <div className="flex flex-wrap items-center gap-2">
            <p id={`${id}-ket-bantu`} className={cn("mr-auto text-[10px] tabular-nums", teks.trim().length > BATAS_KETERANGAN_BERKAS ? "text-rose-700" : "text-muted-foreground")}>
              {teks.trim().length}/{BATAS_KETERANGAN_BERKAS} · Ctrl+Enter simpan · Esc batal
            </p>
            <Button type="button" size="xs" variant="ghost" onClick={batal}>
              Batal
            </Button>
            <Button type="button" size="xs" onClick={() => void simpan()} aria-disabled={proses || undefined} className="aria-disabled:opacity-70">
              {proses && <Spinner className="size-3" aria-hidden="true" />}
              Simpan keterangan
            </Button>
          </div>
          {galat && (
            <p id={`${id}-ket-galat`} role="alert" className="text-[11px] text-rose-700">
              {galat}
            </p>
          )}
        </div>
      ) : b.keterangan ? (
        <div className="flex items-start gap-2 sm:pl-11">
          <p className="min-w-0 flex-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] leading-relaxed whitespace-pre-line text-slate-700">{b.keterangan}</p>
          {izinUbah && (
            <Button ref={tombolUbahRef} type="button" size="icon-xs" variant="ghost" onClick={mulai} aria-label={`Ubah keterangan ${info.label}`}>
              <Pencil aria-hidden="true" />
            </Button>
          )}
        </div>
      ) : (
        izinUbah && (
          <Button ref={tombolUbahRef} type="button" size="xs" variant="ghost" onClick={mulai} className="self-start text-muted-foreground sm:ml-11">
            <Pencil aria-hidden="true" />
            Tambah keterangan
          </Button>
        )
      )}
    </li>
  );
}
