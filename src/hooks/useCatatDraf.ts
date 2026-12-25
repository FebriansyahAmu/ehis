import { useContext, useEffect } from "react";
import { usePathname } from "next/navigation";
import { PemilikDraf } from "@/contexts/PemilikDraf";
import type { JenisDraf } from "@/lib/draf/simpananDraf";
import { kunciAlamat } from "@/lib/tab-kerja/aturanTab";

export type KeadaanIsian = "belum-siap" | "tetap" | "berubah";

export function useCatatDraf<T>(jenis: JenisDraf<T>, subjek: string, isi: T | null, keadaan: KeadaanIsian, pada?: number): void {
  const tab = kunciAlamat(usePathname());
  const pemilik = useContext(PemilikDraf);

  useEffect(() => {
    if (keadaan === "belum-siap" || isi === null || !tab) return;
    if (keadaan === "berubah") jenis.tulis(subjek, { tab, pemilik }, isi, pada);
    else jenis.buang(subjek);
  }, [jenis, subjek, tab, pemilik, isi, keadaan, pada]);
}
