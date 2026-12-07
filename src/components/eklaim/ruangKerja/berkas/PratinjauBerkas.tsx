"use client";

// Pratinjau berkas klaim (C-A26) di dialog. Isi diambil lewat BFF ber-log akses → Blob URL (dilepas saat dialog ditutup /
// berkas berganti; tidak pernah URL langsung ke berkas).
// • Gambar tampil langsung. PDF TIDAK dibingkai: CSP yang ditegakkan memuat object-src 'none' dan dokumen blob
//   mewarisinya — penampil PDF peramban bisa terblokir (keputusan sama dengan Unduh PDF klaim). PDF dibuka lewat Unduh.
// Kepala: jenis, sumber, versi, ukuran, sidik isi, status TTE, keterangan.
// Komponen shadcn: Dialog · Button · Skeleton.

import { useEffect, useState } from "react";
import { Download, FileText, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { isiBerkas } from "@/lib/api/eklaim/berkas";
import type { BerkasDTO } from "@/lib/schemas/eklaim/berkas";
import { cn } from "@/lib/ui/utils";
import { waktu } from "../../shared/klaimLabel";
import { JENIS_INFO, SUMBER_INFO, pesanBerkas, ukuran } from "./berkasLabel";

type Isi = { untuk: string; url: string; nama: string } | { untuk: string; galat: string };

/** Unduh Blob URL sebagai berkas (anchor sementara). */
export function unduhUrl(url: string, nama: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = nama;
  document.body.append(a);
  a.click();
  a.remove();
}

export default function PratinjauBerkas({ klaimId, berkas, onTutup }: { klaimId: string; berkas: BerkasDTO | null; onTutup: () => void }) {
  const [isi, setIsi] = useState<Isi | null>(null);
  const [putaran, setPutaran] = useState(0);

  useEffect(() => {
    if (!berkas) return;
    const ac = new AbortController();
    let url: string | null = null;
    isiBerkas(klaimId, berkas.id, ac.signal).then(
      (h) => {
        url = URL.createObjectURL(h.blob);
        setIsi({ untuk: berkas.id, url, nama: berkas.namaFile });
      },
      (e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setIsi({ untuk: berkas.id, galat: pesanBerkas(e, "Membuka berkas") });
      },
    );
    return () => {
      ac.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [klaimId, berkas, putaran]);

  const kini = isi && berkas && isi.untuk === berkas.id ? isi : null;
  const info = berkas ? JENIS_INFO[berkas.jenis] : null;
  const gambar = berkas?.mime.startsWith("image/");

  return (
    <Dialog open={berkas !== null} onOpenChange={(buka) => !buka && onTutup()}>
      <DialogContent data-accent="teal" className="flex max-h-[92dvh] w-full flex-col gap-3 p-4 sm:max-w-4xl sm:p-5">
        {berkas && info && (
          <>
            <DialogHeader className="gap-1 pr-6 text-left">
              <DialogTitle className="flex items-center gap-2 text-sm">
                <info.Ikon aria-hidden="true" className="size-4 text-teal-700" />
                {info.label}
                {berkas.versi > 1 && <span className="text-xs font-normal text-muted-foreground tabular-nums">versi {berkas.versi}</span>}
              </DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                <span className={cn("rounded px-1.5 py-px font-medium", SUMBER_INFO[berkas.sumber].nada)}>{SUMBER_INFO[berkas.sumber].label}</span>
                <span className="truncate">{berkas.namaFile}</span>
                <span className="tabular-nums">· {ukuran(berkas.ukuran)}</span>
                <span>· {waktu(berkas.diperbaruiAt)}</span>
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {berkas.tteStatus === "ber_tte" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-800">
                  <ShieldCheck aria-hidden="true" className="size-3" />
                  Resume ditandatangani DPJP
                </span>
              )}
              {berkas.tteStatus === "tanpa_tte" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-amber-900">
                  <ShieldAlert aria-hidden="true" className="size-3" />
                  Resume belum ditandatangani DPJP
                </span>
              )}
              <span className="text-muted-foreground" title="Sidik SHA-256 isi berkas — bukti berkas tidak berubah sejak disimpan">
                Sidik <span className="tabular-nums">{berkas.hashPendek}</span>
              </span>
              {berkas.keterangan && <span className="min-w-0 basis-full rounded-md bg-slate-50 px-2 py-1 text-slate-700">{berkas.keterangan}</span>}
            </div>

            <div className="relative min-h-[40dvh] flex-1 overflow-auto rounded-lg border border-slate-200 bg-slate-100">
              {!kini && <Skeleton aria-hidden="true" className="absolute inset-0 rounded-none" />}
              {!kini && <p className="sr-only" role="status">Memuat berkas…</p>}
              {kini && "galat" in kini && (
                <div role="alert" className="flex h-full min-h-[40dvh] flex-col items-center justify-center gap-2 p-6 text-center">
                  <p className="max-w-sm text-xs text-rose-900">{kini.galat}</p>
                  <Button type="button" size="xs" variant="outline" onClick={() => setPutaran((n) => n + 1)}>
                    Coba lagi
                  </Button>
                </div>
              )}
              {kini && "url" in kini &&
                (gambar ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Blob URL lokal, bukan aset yang bisa dioptimasi
                  <img src={kini.url} alt={`${info.label} — ${berkas.namaFile}`} className="mx-auto h-full max-h-[70dvh] w-auto object-contain" />
                ) : (
                  <div className="flex h-full min-h-[40dvh] flex-col items-center justify-center gap-3 p-6 text-center">
                    <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-2xl bg-white text-teal-700 shadow-sm">
                      <FileText className="size-7" />
                    </span>
                    <div className="flex max-w-sm flex-col gap-1">
                      <p className="text-xs font-semibold">Berkas PDF siap dibuka</p>
                      <p className="text-[11px] text-muted-foreground">
                        Demi keamanan, PDF tidak ditampilkan di dalam halaman. Unduh untuk membukanya di penampil PDF perangkat Anda.
                      </p>
                    </div>
                    <Button type="button" size="xs" onClick={() => unduhUrl(kini.url, kini.nama)}>
                      <Download aria-hidden="true" />
                      Unduh PDF
                    </Button>
                  </div>
                ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => kini && "url" in kini && unduhUrl(kini.url, kini.nama)}
                aria-disabled={!kini || !("url" in kini) || undefined}
                className="aria-disabled:opacity-60"
              >
                <Download aria-hidden="true" />
                Unduh
              </Button>
              <Button type="button" size="xs" onClick={onTutup}>
                Tutup
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
