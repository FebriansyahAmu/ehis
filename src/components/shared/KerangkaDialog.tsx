import { useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { TOMBOL_BAHAYA, TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { KonfirmasiBuang } from "@/components/shared/draf/KonfirmasiBuang";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useFokusAsal } from "@/hooks/useFokusAsal";
import { cn } from "@/lib/ui/utils";

export function KerangkaDialog({
  buka, onBuka, ikon: Ikon, judul, deskripsi, kepala, simpan, bahaya = false, siap = true, memproses, galat, belumDisimpan, tombolLain, onSimpan, className, children,
}: {
  buka: boolean;
  onBuka: (buka: boolean) => void;
  ikon: LucideIcon;
  judul: string;
  deskripsi: ReactNode;
  kepala?: ReactNode;
  simpan: string;
  bahaya?: boolean;
  siap?: boolean;
  memproses: boolean;
  galat: string | null;
  belumDisimpan: readonly string[];
  tombolLain?: ReactNode;
  onSimpan: () => void;
  className?: string;
  children: ReactNode;
}) {
  const [tanyaBuang, setTanyaBuang] = useState(false);
  const fokusAsal = useFokusAsal();

  function mintaTutup() {
    if (memproses) return;
    if (belumDisimpan.length > 0) setTanyaBuang(true);
    else onBuka(false);
  }

  return (
    <Dialog open={buka} onOpenChange={(berikut) => !berikut && mintaTutup()}>
      <DialogContent
        {...fokusAsal}
        data-accent="emerald"
        onInteractOutside={(e) => e.preventDefault()}
        className={cn(
          "flex h-dvh max-h-dvh w-full max-w-full flex-col gap-0 overflow-hidden rounded-none border-0 bg-slate-50 p-0 text-foreground sm:h-auto sm:max-h-[min(92dvh,52rem)] sm:max-w-3xl sm:rounded-2xl",
          className,
        )}
      >
        <DialogHeader className="gap-3 border-b border-slate-200/70 bg-white px-5 pt-4 pb-3 text-left sm:px-6">
          <div className="flex items-center gap-3 pr-8">
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <Ikon className="size-4" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-sm font-semibold">{judul}</DialogTitle>
              <DialogDescription className="text-xs">{deskripsi}</DialogDescription>
            </div>
          </div>
          {kepala}
        </DialogHeader>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (siap && !memproses) onSimpan();
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="@container relative min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">{children}</div>
          <DialogFooter className="flex-col gap-2 border-t border-slate-200/70 bg-white px-5 py-3 sm:flex-col sm:px-6">
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900 empty:hidden">
              {galat}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button type="button" variant="ghost" size="xs" onClick={mintaTutup} aria-disabled={memproses} className={cn(SENTUH, "mr-auto")}>
                Batal
              </Button>
              {tombolLain}
              <Button type="submit" size="xs" disabled={!siap} aria-disabled={memproses} className={cn(SENTUH, bahaya ? TOMBOL_BAHAYA : TOMBOL_UTAMA)}>
                {memproses && <Spinner aria-hidden="true" />}
                {memproses ? "Menyimpan…" : simpan}
              </Button>
            </div>
          </DialogFooter>
        </form>
        {tanyaBuang && (
          <KonfirmasiBuang
            judul="Tutup tanpa menyimpan?"
            isian={belumDisimpan}
            onBuang={() => onBuka(false)}
            onBatal={() => setTanyaBuang(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
