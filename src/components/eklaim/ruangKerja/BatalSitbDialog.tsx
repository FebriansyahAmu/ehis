"use client";

// Konfirmasi batal validasi SITB (C-A20 · sitb_invalidate). Klaim kembali tertahan di syarat SITB sampai nomor
// divalidasi lagi; data di aplikasi SITB tidak berubah. Fokus awal di "Batal" (aksi ini membuka gerbang lagi).
// Tidak bisa ditutup selama proses. Komponen shadcn: Dialog · Button · Spinner.

import { useState } from "react";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { batalSitb } from "@/lib/api/eklaim/klaim";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { GalatSederhana, pesanGalat } from "../shared/klaimUi";

export default function BatalSitbDialog({
  klaim,
  modeContoh,
  onTutup,
  onBerhasil,
}: {
  /** null = tertutup. */
  klaim: KlaimDetailDTO | null;
  modeContoh: boolean;
  onTutup: () => void;
  onBerhasil: (k: KlaimDetailDTO) => void;
}) {
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const tutup = () => {
    if (proses) return;
    setGalat(null);
    onTutup();
  };

  const jalankan = async () => {
    if (!klaim || proses) return;
    setProses(true);
    setGalat(null);
    try {
      onBerhasil(await batalSitb(klaim.id, { expectedVersion: klaim.version }));
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  };

  return (
    <Dialog open={klaim !== null} onOpenChange={(buka) => !buka && tutup()}>
      <DialogContent
        data-accent="teal"
        showCloseButton={!proses}
        onInteractOutside={(e) => proses && e.preventDefault()}
        onEscapeKeyDown={(e) => proses && e.preventDefault()}
        className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto overscroll-contain sm:max-w-sm"
      >
        <DialogHeader className="gap-1.5">
          <span aria-hidden="true" className="mb-1 flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <Undo2 className="size-4" />
          </span>
          <DialogTitle className="text-sm">
            Batalkan validasi SITB <span className="tabular-nums">{klaim?.sitb.nomor}</span>?
          </DialogTitle>
          <DialogDescription className="text-xs">
            Final klaim kembali tertahan di syarat SITB sampai No. Register divalidasi lagi. Data di aplikasi SITB tidak
            berubah — pakai ini bila nomor salah input atau diagnosa TB ternyata tidak tepat.
          </DialogDescription>
        </DialogHeader>

        {galat && <GalatSederhana judul="Batal validasi SITB gagal" pesan={galat} />}
        {modeContoh && <p className="text-[11px] text-muted-foreground">Mode data contoh: hanya mengubah data contoh di browser ini.</p>}

        <DialogFooter>
          <Button type="button" variant="outline" size="sm" autoFocus onClick={tutup} aria-disabled={proses || undefined} className="aria-disabled:opacity-50">
            Batal
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void jalankan()}
            aria-disabled={proses || undefined}
            className="bg-amber-600 text-white hover:bg-amber-700 focus-visible:ring-amber-600/40 aria-disabled:cursor-wait"
          >
            {proses ? <Spinner className="size-3.5" aria-hidden="true" /> : <Undo2 aria-hidden="true" />}
            {proses ? "Membatalkan…" : "Batalkan validasi"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
