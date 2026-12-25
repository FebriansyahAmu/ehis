import { useEffect } from "react";
import { usePathname } from "next/navigation";
import type { JenisDraf } from "@/lib/draf/simpananDraf";
import { kunciAlamat } from "@/lib/tab-kerja/aturanTab";

export type KeadaanIsian = "belum-siap" | "tetap" | "berubah";

export function useCatatDraf<T>(jenis: JenisDraf<T>, subjek: string, isi: T | null, keadaan: KeadaanIsian): void {
  const tab = kunciAlamat(usePathname());

  useEffect(() => {
    if (keadaan === "belum-siap" || isi === null || !tab) return;
    if (keadaan === "berubah") jenis.tulis(subjek, tab, isi);
    else jenis.buang(subjek);
  }, [jenis, subjek, tab, isi, keadaan]);
}
