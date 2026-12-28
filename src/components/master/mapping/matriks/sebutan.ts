import { createContext, useContext } from "react";
import type { LucideIcon } from "lucide-react";

export interface SebutanMatriks {
  ikon: LucideIcon;
  judul: string;
  deskripsi: string;
  baris: string;
  ruangan: string;
  terisi: string;
  cari: string;
  lepas: string;
  katalog: { isi: string; label: string; href: string };
}

export const SebutanContext = createContext<SebutanMatriks | null>(null);

export function useSebutan(): SebutanMatriks {
  const sebutan = useContext(SebutanContext);
  if (!sebutan) throw new Error("useSebutan dipakai di luar PaneMatriks");
  return sebutan;
}

export const kapital = (teks: string): string => teks.charAt(0).toUpperCase() + teks.slice(1);
