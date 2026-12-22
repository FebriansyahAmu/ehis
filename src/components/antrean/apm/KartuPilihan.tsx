"use client";

import type { ComponentProps, ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";

interface Props extends Omit<ComponentProps<typeof Button>, "children" | "title"> {
  judul: string;
  ket?: ReactNode;
  ikon?: LucideIcon;
  /** Pilihan sebelumnya, ditandai saat pasien kembali ke layar ini. */
  terpilih?: boolean;
  /** Untuk layar dengan sedikit pilihan. */
  besar?: boolean;
}

/** Kartu yang sekali tekan langsung melanjutkan ke langkah berikutnya. */
export function KartuPilihan({ judul, ket, ikon: Ikon, terpilih, besar, className, ...props }: Props) {
  return (
    <Button
      variant="outline"
      aria-current={terpilih ? "true" : undefined}
      className={cn(
        "h-auto min-h-20 w-full justify-start gap-4 rounded-2xl p-4 text-left whitespace-normal has-[>svg]:px-4",
        "hover:border-primary/40 hover:bg-primary/5 active:scale-[0.99] motion-reduce:active:scale-100",
        besar && "min-h-44 gap-6 rounded-3xl p-8 has-[>svg]:px-8",
        terpilih && "border-primary bg-primary/5 ring-1 ring-primary",
        className,
      )}
      {...props}
    >
      {Ikon && (
        <span className={cn("flex shrink-0 items-center justify-center bg-primary/10 text-primary", besar ? "size-18 rounded-2xl" : "size-12 rounded-xl")}>
          <Ikon className={besar ? "size-9" : "size-6"} aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={cn("block leading-snug font-semibold", besar ? "text-2xl" : "text-lg")}>{judul}</span>
        {ket && <span className={cn("mt-0.5 block leading-snug font-normal text-muted-foreground", besar ? "text-lg" : "text-base")}>{ket}</span>}
      </span>
      <ChevronRight className="size-6 text-muted-foreground" aria-hidden />
    </Button>
  );
}
