import { useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";

export function useAksi() {
  const [memproses, setMemproses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function jalankan(aksi: () => Promise<unknown>): Promise<boolean> {
    if (memproses) return false;
    setMemproses(true);
    setGalat(null);
    try {
      await aksi();
      return true;
    } catch (e) {
      setGalat(pesanGalat(e));
      return false;
    } finally {
      setMemproses(false);
    }
  }

  return { memproses, galat, jalankan, lupakanGalat: () => setGalat(null) };
}
