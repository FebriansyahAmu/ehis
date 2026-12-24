"use client";

import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/ui/utils";
import { PapanKetik } from "./papan/PapanKetik";

/** Ukuran tombol utama anjungan: mudah ditekan dari posisi berdiri. */
export const TOMBOL = "h-14 rounded-xl px-6 text-lg has-[>svg]:px-6 [&_svg:not([class*='size-'])]:size-5";

interface Props {
  judul: string;
  ket?: ReactNode;
  onKembali?: () => void;
  lain?: ReactNode;
  /** Tidak diisi di langkah pertama: "Kembali" sudah kembali ke awal. */
  onMulaiLagi?: () => void;
  /** Tombol utama di kanan bawah. `onKirim` menjadikan layar ini formulir. */
  utama?: { label: string; ikon?: ReactNode; onTekan?: () => void };
  onKirim?: () => void;
  /** Papan ketik: di samping isian (layar lebar) atau selebar layar di bawah. */
  papan?: "samping" | "bawah";
  /** Isi dua kolom yang butuh lebar lebih. */
  luas?: boolean;
  children: ReactNode;
}

/** Kerangka satu langkah: judul, isi yang bergulir, papan ketik, dan bilah tombol yang selalu terlihat. */
export function Layar({ judul, ket, onKembali, lain, onMulaiLagi, utama, onKirim, papan, luas, children }: Props) {
  const formId = useId();
  const refJudul = useRef<HTMLHeadingElement>(null);

  // Layar tanpa isian: fokus ke judul agar pembaca layar mengumumkan langkah baru.
  useEffect(() => {
    if (!papan) refJudul.current?.focus({ preventScroll: true });
  }, [papan]);

  const kirim = (e: FormEvent) => {
    e.preventDefault();
    onKirim?.();
  };
  const isi = onKirim ? <form id={formId} onSubmit={kirim} noValidate>{children}</form> : children;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        <div
          className={cn(
            "mx-auto w-full px-6",
            papan === "bawah" ? "max-w-4xl py-5 @4xl:py-4" : luas ? "max-w-6xl py-6" : "max-w-5xl py-6",
            papan === "samping" && "grid gap-x-14 gap-y-6 @4xl:grid-cols-[minmax(0,1fr)_22rem] @4xl:items-center @4xl:py-8",
          )}
        >
          <div className="min-w-0">
            <h1 ref={refJudul} tabIndex={-1} className="text-3xl leading-tight font-semibold tracking-tight text-balance outline-none">{judul}</h1>
            {ket && <p className="mt-2 text-lg leading-snug text-pretty text-muted-foreground">{ket}</p>}
            <div className={papan === "bawah" ? "mt-4 @4xl:mt-3" : "mt-6"}>{isi}</div>
          </div>
          {papan === "samping" && <div className="hidden @4xl:block"><PapanKetik besar /></div>}
        </div>
      </div>

      {papan && (
        <div className={cn("shrink-0 border-t border-border bg-slate-100 px-4 py-3", papan === "samping" && "@4xl:hidden")}>
          <PapanKetik />
        </div>
      )}

      <footer className="flex shrink-0 flex-wrap items-center gap-3 border-t border-border bg-background px-6 py-4">
        {onKembali && <Button variant="outline" className={TOMBOL} onClick={onKembali}><ArrowLeft aria-hidden />Kembali</Button>}
        {lain}
        {onMulaiLagi && <MulaiLagi onYa={onMulaiLagi} />}
        {utama && (
          <Button
            type={onKirim ? "submit" : "button"}
            form={onKirim ? formId : undefined}
            onClick={utama.onTekan}
            className={cn(TOMBOL, "ml-auto min-w-48 px-8 font-semibold has-[>svg]:px-8")}
          >
            {utama.label}
            {utama.ikon}
          </Button>
        )}
      </footer>
    </div>
  );
}

function MulaiLagi({ onYa }: { onYa: () => void }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className={cn(TOMBOL, "text-base text-muted-foreground @max-xl:px-3")}>
          <RotateCcw aria-hidden /><span className="@max-xl:sr-only">Mulai dari awal</span>
        </Button>
      </DialogTrigger>
      <DialogContent data-accent="teal" showCloseButton={false} className="gap-6 rounded-2xl p-8 sm:max-w-xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-2xl">Mulai dari awal?</DialogTitle>
          <DialogDescription className="text-lg">Data yang sudah Anda isi akan dihapus dari layar ini.</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-3">
          <DialogClose asChild><Button variant="outline" className={TOMBOL}>Tidak, lanjutkan</Button></DialogClose>
          <DialogClose asChild><Button className={TOMBOL} onClick={onYa}>Ya, mulai dari awal</Button></DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
