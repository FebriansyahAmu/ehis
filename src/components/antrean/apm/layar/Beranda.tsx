"use client";

import { useEffect, useRef } from "react";
import { ArrowRight, CalendarCheck, Check, IdCard, UserPlus, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";

export type PilihanAwal = "cari" | "baru" | "booking";

function KartuUtama({ judul, ket, ikon: Ikon, siapkan, onTekan }: {
  judul: string; ket: string; ikon: LucideIcon; siapkan: readonly string[]; onTekan: () => void;
}) {
  return (
    <Button
      variant="outline"
      onClick={onTekan}
      className={cn(
        "group h-auto flex-col items-start justify-start gap-0 rounded-3xl p-7 text-left font-normal whitespace-normal",
        "hover:border-primary/40 hover:bg-background active:scale-[0.99] motion-reduce:active:scale-100",
      )}
    >
      <span className="flex w-full items-center justify-between">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Ikon className="size-8" aria-hidden /></span>
        <span className="flex size-12 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground group-active:bg-primary group-active:text-primary-foreground">
          <ArrowRight className="size-6" aria-hidden />
        </span>
      </span>
      <span className="mt-5 block text-3xl leading-tight font-semibold tracking-tight">{judul}</span>
      <span className="mt-1 block text-lg leading-snug text-muted-foreground">{ket}</span>
      <span className="mt-5 flex w-full flex-wrap gap-x-5 gap-y-1 border-t border-border pt-4 text-base">
        <span className="text-muted-foreground">Siapkan</span>
        {siapkan.map((s) => (
          <span key={s} className="flex items-center gap-1.5"><Check className="size-4 text-primary" aria-hidden />{s}</span>
        ))}
      </span>
    </Button>
  );
}

export function Beranda({ onPilih }: { onPilih: (layar: PilihanAwal) => void }) {
  const refJudul = useRef<HTMLHeadingElement>(null);
  useEffect(() => refJudul.current?.focus({ preventScroll: true }), []);

  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
      <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col justify-center gap-7 px-6 py-8">
        <div>
          <h1 ref={refJudul} tabIndex={-1} className="text-4xl leading-tight font-semibold tracking-tight text-balance outline-none">Ambil nomor antrean</h1>
          <p className="mt-2 text-xl leading-snug text-muted-foreground">Pendaftaran rawat jalan untuk hari ini. Sentuh pilihan yang sesuai.</p>
        </div>

        <div className="grid gap-4 @3xl:grid-cols-2">
          <KartuUtama judul="Pasien lama" ket="Pernah berobat di rumah sakit ini" ikon={IdCard} siapkan={["No. rekam medis, NIK, atau kartu BPJS", "Tanggal lahir"]} onTekan={() => onPilih("cari")} />
          <KartuUtama judul="Pasien baru" ket="Pertama kali berobat di sini, data diisi petugas" ikon={UserPlus} siapkan={["KTP", "Kartu BPJS bila ada"]} onTekan={() => onPilih("baru")} />

          <Button
            data-accent="sky"
            variant="outline"
            onClick={() => onPilih("booking")}
            className={cn(
              "h-auto justify-start gap-5 rounded-3xl border-primary/25 bg-primary/5 p-6 text-left font-normal whitespace-normal has-[>svg]:px-6 @3xl:col-span-2",
              "hover:border-primary/50 hover:bg-primary/10 active:scale-[0.99] motion-reduce:active:scale-100",
            )}
          >
            <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><CalendarCheck className="size-8" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-2xl leading-tight font-semibold tracking-tight">Check-in booking</span>
              <span className="mt-1 block text-lg leading-snug text-muted-foreground">Sudah booking lewat Mobile JKN atau di rumah sakit ini? Siapkan kode booking atau struknya.</span>
            </span>
            <ArrowRight className="size-7 text-primary" aria-hidden />
          </Button>
        </div>

        <p className="text-base text-muted-foreground">Perlu bantuan? Petugas di loket admisi siap membantu Anda.</p>
      </div>
    </div>
  );
}
