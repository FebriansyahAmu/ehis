"use client";

// Riwayat hasil penunjang kunjungan: saring per jenis, kartu per hasil (kategori, waktu, pemeriksa,
// narasi), rincian isian + nilai turunan (Collapsible), "Jadikan dasar" (salin isian ke form — EKG
// serial), hapus lewat dialog konfirmasi (soft-delete; koreksi = hapus + simpan baru).

import { useMemo, useState } from "react";
import { ChevronDown, ClipboardList, Copy, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/ui/utils";
import { evaluasi, formUntuk, semuaIsian, type DefIsian, type Isian, type KonteksPasien, type NilaiBaris } from "@/lib/pemeriksaan/penunjang";
import { fmt, labelOpsi } from "@/lib/pemeriksaan/penunjang/bantu";
import type { PemeriksaanPenunjangDTO } from "@/lib/schemas/pemeriksaan/pemeriksaanPenunjang";
import { IKON_JENIS, KATEGORI, KATEGORI_LENCANA, NADA_LENCANA, SENTUH } from "./penunjangUi";

function teksNilai(def: DefIsian, v: unknown): string {
  if (def.tipe === "angka" && typeof v === "number") return `${fmt(v, def.desimal ?? 0)}${def.satuan ? ` ${def.satuan}` : ""}`;
  if (def.tipe === "pilih" && typeof v === "string") return labelOpsi(def.opsi, v);
  if (def.tipe === "multi" && Array.isArray(v)) return (v as string[]).map((x) => labelOpsi(def.opsi, x)).join(", ");
  if (def.tipe === "tabel" && Array.isArray(v)) return `${(v as NilaiBaris[]).length} baris`;
  return typeof v === "string" ? v : "";
}

function RincianIsian({ jenis, isian, konteks }: { jenis: string; isian: Isian; konteks: KonteksPasien }) {
  const form = formUntuk(jenis);
  if (!form) return null;
  const { turunan } = evaluasi(form, isian, konteks);
  const defs = semuaIsian(form).filter((d) => isian[d.key] !== undefined && d.tipe !== "teks");
  return (
    <div className="mt-2 flex flex-col gap-2 rounded-lg bg-slate-50 p-3">
      {turunan.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Nilai turunan">
          {turunan.map((t) => (
            <li key={t.label} className={cn("rounded-md px-2 py-0.5 text-[10px] ring-1", NADA_LENCANA[t.nada])}>
              <span className="opacity-75">{t.label}:</span> <span className="font-semibold tabular-nums">{t.nilai}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-[11px] @md:grid-cols-2 @3xl:grid-cols-3">
        {defs.map((d) => (
          <div key={d.key} className="flex min-w-0 gap-1.5">
            <dt className="shrink-0 text-slate-500">{d.label}:</dt>
            <dd className="min-w-0 truncate font-medium text-slate-700 tabular-nums" title={teksNilai(d, isian[d.key])}>{teksNilai(d, isian[d.key])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function RiwayatPenunjang({
  entries, memuat, konteks, onHapus, onJadikanDasar,
}: {
  entries: PemeriksaanPenunjangDTO[];
  memuat: boolean;
  konteks: KonteksPasien;
  onHapus: (id: string) => Promise<void>;
  onJadikanDasar: (e: PemeriksaanPenunjangDTO) => void;
}) {
  const [saring, setSaring] = useState<string>("semua");
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [menghapus, setMenghapus] = useState(false);

  const jumlah = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries) m.set(e.jenis, (m.get(e.jenis) ?? 0) + 1);
    return m;
  }, [entries]);
  const tampil = saring === "semua" ? entries : entries.filter((e) => e.jenis === saring);
  const target = entries.find((e) => e.id === hapusId);

  async function konfirmasiHapus() {
    if (!hapusId) return;
    setMenghapus(true);
    try {
      await onHapus(hapusId);
      setHapusId(null);
    } finally {
      setMenghapus(false);
    }
  }

  return (
    <section aria-labelledby="riwayat-penunjang" className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="riwayat-penunjang" className="text-xs font-semibold text-slate-800">
          Hasil tersimpan <span className="font-normal tabular-nums text-slate-400">· {entries.length}</span>
        </h3>
        {jumlah.size > 1 && (
          <div role="group" aria-label="Saring jenis" className="flex flex-wrap gap-1">
            {[["semua", entries.length] as const, ...[...jumlah.entries()]].map(([j, n]) => (
              <Button
                key={j}
                type="button"
                size="xs"
                variant="secondary"
                aria-pressed={saring === j}
                onClick={() => setSaring(j)}
                className={cn("h-6 bg-slate-100 font-normal text-slate-600", SENTUH, saring === j && "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200")}
              >
                {j === "semua" ? "Semua" : formUntuk(j)?.singkat ?? j}
                <span className="tabular-nums opacity-70">{n}</span>
              </Button>
            ))}
          </div>
        )}
      </div>

      {memuat ? (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Memuat hasil">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
      ) : tampil.length === 0 ? (
        <Empty className="rounded-xl border border-dashed border-slate-200 bg-white py-8">
          <EmptyHeader>
            <EmptyMedia variant="icon"><ClipboardList className="text-slate-400" /></EmptyMedia>
            <EmptyTitle className="text-xs">Belum ada hasil penunjang</EmptyTitle>
            <EmptyDescription className="text-[11px]">Hasil yang disimpan dari form di atas tampil di sini, terbaru di atas.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {tampil.map((e) => {
            const Ikon = IKON_JENIS[e.jenis] ?? IKON_JENIS.Lainnya;
            const kat = KATEGORI.find((k) => k.v === e.kategori);
            return (
              <li key={e.id} className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-xs">
                <Collapsible>
                  <div className="flex items-start gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><Ikon aria-hidden className="size-4" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-xs font-semibold text-slate-800">{formUntuk(e.jenis)?.judul ?? e.jenis}</span>
                        {kat && <Badge variant="outline" className={cn("h-5 px-1.5 text-[10px] ring-1", KATEGORI_LENCANA[kat.v])}>{kat.label}</Badge>}
                        {e.keterangan && <span className="text-[11px] text-slate-500">· {e.keterangan}</span>}
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-slate-400">
                        <span className="tabular-nums">{[e.tanggal, e.jam].filter(Boolean).join(" · ")}</span>
                        {e.pemeriksa && <span>· {e.pemeriksa}</span>}
                      </p>
                      <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">{e.hasil}</p>
                      {e.kesimpulan && <p className="mt-1.5 text-[11px] font-medium text-slate-800">Kesan: {e.kesimpulan}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {e.isian && (
                        <Button type="button" variant="ghost" size="icon-xs" onClick={() => onJadikanDasar(e)} aria-label="Jadikan dasar isian baru" title="Jadikan dasar isian baru" className={cn("text-slate-400 hover:text-indigo-700", SENTUH)}>
                          <Copy />
                        </Button>
                      )}
                      <Button type="button" variant="ghost" size="icon-xs" onClick={() => setHapusId(e.id)} aria-label="Hapus hasil" title="Hapus hasil" className={cn("text-slate-400 hover:bg-rose-50 hover:text-rose-600", SENTUH)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                  {(e.isian || e.hasil.length > 220) && (
                    <>
                      <CollapsibleTrigger className={cn("group mt-2 ml-11 inline-flex items-center gap-1 text-[10px] font-medium text-indigo-700 hover:underline", SENTUH)}>
                        <ChevronDown aria-hidden className="size-3 transition-transform group-data-[state=open]:rotate-180" />
                        <span className="group-data-[state=open]:hidden">Lihat rincian</span>
                        <span className="hidden group-data-[state=open]:inline">Tutup rincian</span>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="ml-11">
                        {e.hasil.length > 220 && <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">{e.hasil}</p>}
                        {e.isian && <RincianIsian jenis={e.jenis} isian={e.isian} konteks={konteks} />}
                      </CollapsibleContent>
                    </>
                  )}
                </Collapsible>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={!!hapusId} onOpenChange={(o) => !o && !menghapus && setHapusId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">Hapus hasil {target ? formUntuk(target.jenis)?.singkat ?? target.jenis : ""}?</DialogTitle>
            <DialogDescription className="text-xs">
              Hasil disembunyikan dari rekam medis tetapi jejaknya tetap tersimpan untuk audit. Untuk koreksi, simpan hasil baru setelah menghapus.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" size="xs" onClick={() => setHapusId(null)} disabled={menghapus}>Batal</Button>
            <Button type="button" size="xs" onClick={konfirmasiHapus} disabled={menghapus} className="bg-rose-600 text-white hover:bg-rose-700">
              {menghapus ? <Loader2 className="animate-spin" /> : <Trash2 />} Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
