import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";
import { TOMBOL_BAHAYA, TOMBOL_UTAMA } from "../shared/antreanUi";

const GAYA = {
  utama: `${TOMBOL_UTAMA} aria-disabled:hover:bg-emerald-600`,
  bahaya: `${TOMBOL_BAHAYA} aria-disabled:hover:bg-rose-600`,
  biasa: "",
} as const;

interface Props extends Omit<ComponentProps<typeof Button>, "disabled" | "children"> {
  ikon: LucideIcon;
  gaya?: keyof typeof GAYA;
  berjalan?: boolean;
  terkunci?: boolean;
  children: ReactNode;
}

export function TombolAksi({
  ikon: Ikon,
  gaya = "biasa",
  berjalan = false,
  terkunci = false,
  className,
  onClick,
  children,
  ...sisa
}: Props) {
  const mati = berjalan || terkunci;
  return (
    <Button
      type="button"
      size="xs"
      {...sisa}
      aria-disabled={mati}
      onClick={(e) => (mati ? e.preventDefault() : onClick?.(e))}
      className={cn("aria-disabled:cursor-not-allowed aria-disabled:opacity-50", GAYA[gaya], className)}
    >
      {berjalan ? <Spinner role={undefined} aria-hidden="true" /> : <Ikon aria-hidden="true" />}
      {children}
    </Button>
  );
}
