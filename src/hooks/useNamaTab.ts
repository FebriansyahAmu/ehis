import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { kenalkanTab } from "@/lib/tab-kerja/simpananTab";

export function useNamaTab(nama: string | undefined, noRm: string | undefined): void {
  const alamat = usePathname();

  useEffect(() => {
    if (nama && noRm) kenalkanTab(alamat, { nama, noRm });
  }, [alamat, nama, noRm]);
}
