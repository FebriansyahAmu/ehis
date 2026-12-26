"use client";

import { useState, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { useFokusAsal } from "@/hooks/useFokusAsal";

export type HasilSimpan = Promise<string | null> | null;

export function DialogIsian({
  buka,
  onBuka,
  judul,
  deskripsi,
  simpan,
  onSimpan,
  tombolLain,
  children,
}: {
  buka: boolean;
  onBuka: (buka: boolean) => void;
  judul: string;
  deskripsi: ReactNode;
  simpan: string;
  onSimpan: () => HasilSimpan;
  tombolLain?: ReactNode;
  children: ReactNode;
}) {
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const fokusAsal = useFokusAsal();

  async function kirim() {
    if (mengirim) return;
    setGalat(null);
    const proses = onSimpan();
    if (!proses) return;
    setMengirim(true);
    const pesan = await proses;
    setMengirim(false);
    if (pesan) setGalat(pesan);
    else onBuka(false);
  }

  function ubahBuka(berikut: boolean) {
    if (!mengirim) onBuka(berikut);
  }

  return (
    <Dialog open={buka} onOpenChange={ubahBuka}>
      <DialogContent
        {...fokusAsal}
        data-accent="emerald"
        className="max-h-[90dvh] overflow-y-auto rounded-xl border-0 p-5 sm:max-w-md"
      >
        <form
          noValidate
          className="flex min-w-0 flex-col gap-4"
          onChange={() => setGalat(null)}
          onSubmit={(e) => {
            e.preventDefault();
            void kirim();
          }}
        >
          <DialogHeader className="gap-1.5 pr-6 text-left">
            <DialogTitle className="text-sm font-semibold">{judul}</DialogTitle>
            <DialogDescription className="text-xs/relaxed">{deskripsi}</DialogDescription>
          </DialogHeader>
          {children}
          <div role="alert" className="empty:hidden">
            {galat && (
              <p className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900">
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                {galat}
              </p>
            )}
          </div>
          <DialogFooter className="flex-row items-center justify-end">
            {tombolLain && <div className="mr-auto">{tombolLain}</div>}
            <Button type="button" variant="ghost" size="xs" aria-disabled={mengirim} onClick={() => ubahBuka(false)}>
              Batal
            </Button>
            <Button type="submit" size="xs" aria-disabled={mengirim} className={TOMBOL_UTAMA}>
              {mengirim && <Spinner aria-hidden="true" />}
              {mengirim ? "Menyimpan…" : simpan}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
