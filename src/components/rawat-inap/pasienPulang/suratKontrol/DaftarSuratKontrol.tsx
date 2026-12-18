"use client";

// Daftar surat kontrol yang sudah terbit (kunjungan ini): kartu tanggal + poli/dokter + nomor,
// aksi kecil Cetak · Ubah · Batalkan. Batal = dialog konfirmasi (BPJS → RencanaKontrol/Delete).

import { useState } from "react";
import { MoreHorizontal, Pencil, Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { deleteJadwalKontrol, type JadwalKontrolDTO } from "@/lib/api/jadwalKontrol/jadwalKontrol";
import { selisihHari } from "@/lib/sep/pulangSep";
import { Lencana, fmtTgl, fmtWaktu, pesanGalat } from "./suratKontrolUi";

export default function DaftarSuratKontrol({
  items, kunjunganId, hariIni, tglPulang, bisaUbah, onCetak, onUbah, onDihapus,
}: {
  items: JadwalKontrolDTO[];
  kunjunganId: string;
  hariIni: string;
  tglPulang: string | null;
  /** Gerbang terbuka (langkah 1–2 beres) — ubah/batal hanya saat itu. */
  bisaUbah: boolean;
  onCetak: (i: number) => void;
  onUbah: (j: JadwalKontrolDTO) => void;
  onDihapus: (id: string) => void;
}) {
  const [hapus, setHapus] = useState<JadwalKontrolDTO | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function batalkan() {
    if (!hapus) return;
    setSibuk(true);
    try {
      await deleteJadwalKontrol(kunjunganId, hapus.id);
      onDihapus(hapus.id);
      toast.success("Surat kontrol dibatalkan", hapus.noReferensi ?? hapus.nomor);
      setHapus(null);
    } catch (e) {
      toast.error("Gagal membatalkan surat kontrol", pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  }

  return (
    <>
      <ul className="grid gap-2">
        {items.map((j, i) => {
          const lewat = j.tanggal < hariIni;
          const [, bln, hr] = j.tanggal.split("-");
          const hPlus = tglPulang ? selisihHari(tglPulang, j.tanggal) : null;
          return (
            <li key={j.id} className={cn(
              "@container flex items-stretch gap-3 rounded-lg border bg-white p-2.5 transition-colors",
              lewat ? "border-slate-200 opacity-80" : "border-slate-200 hover:border-emerald-300",
            )}>
              <div aria-hidden="true" className={cn(
                "flex w-14 shrink-0 flex-col items-center justify-center rounded-md py-1 ring-1",
                lewat ? "bg-slate-50 text-slate-500 ring-slate-200" : "bg-emerald-50 text-emerald-800 ring-emerald-200",
              )}>
                <span className="text-lg leading-none font-semibold tabular-nums">{Number(hr)}</span>
                <span className="text-[10px] uppercase">{new Date(2000, Number(bln) - 1, 1).toLocaleDateString("id-ID", { month: "short" })}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-xs font-semibold text-slate-800">{fmtTgl(j.tanggal)}</p>
                  {hPlus !== null && <Lencana nada="info" titik={false}>H+{hPlus}</Lencana>}
                  {j.noReferensi
                    ? <Lencana nada="aman">Terdaftar di BPJS</Lencana>
                    : <Lencana nada="netral">Internal RS</Lencana>}
                  {lewat && <Lencana nada="netral" titik={false}>Sudah lewat</Lencana>}
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-600">{j.poliNama} · {j.dokterNama || "—"}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                  {j.noReferensi ? <>No. <span className="font-medium text-slate-700">{j.noReferensi}</span> · </> : null}
                  {j.nomor} · terbit {fmtWaktu(j.createdAt)}
                </p>
              </div>
              <div className="flex shrink-0 items-start gap-1">
                <Button size="xs" variant="outline" onClick={() => onCetak(i)}><Printer />Cetak</Button>
                {bisaUbah && !lewat && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon-xs" variant="ghost" aria-label={`Aksi lain surat ${j.noReferensi ?? j.nomor}`}><MoreHorizontal /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-36">
                      <DropdownMenuItem className="text-xs" onSelect={() => onUbah(j)}><Pencil className="size-3.5" />Ubah jadwal</DropdownMenuItem>
                      <DropdownMenuItem className="text-xs text-red-700 focus:text-red-800" onSelect={() => setHapus(j)}><Trash2 className="size-3.5" />Batalkan surat</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog open={!!hapus} onOpenChange={(v) => { if (!v && !sibuk) setHapus(null); }}>
        <DialogContent data-accent="emerald" className="sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base">Batalkan surat kontrol?</DialogTitle>
            <DialogDescription className="text-xs">
              {hapus?.noReferensi
                ? <>Surat <span className="font-medium tabular-nums">{hapus.noReferensi}</span> akan dihapus juga di V-Claim (RencanaKontrol/Delete). Pasien tidak bisa memakai surat ini lagi.</>
                : "Surat internal ini akan dibatalkan dan tidak bisa dicetak lagi."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button size="xs" variant="outline" disabled={sibuk} onClick={() => setHapus(null)}>Tetap simpan</Button>
            <Button size="xs" disabled={sibuk} onClick={batalkan} className="bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-300">
              {sibuk ? <Spinner className="size-3" /> : <Trash2 />}Batalkan surat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
