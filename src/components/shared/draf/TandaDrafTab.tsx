import { useDaftarDraf, type AcuanDraf } from "@/lib/draf/simpananDraf";
import { TandaDraf } from "./TandaDraf";

export function TandaDrafTab({ draf = [], subjek }: { draf?: readonly AcuanDraf[]; subjek: string }) {
  const daftar = useDaftarDraf();
  const ada = draf.some((jenis) => daftar.some((d) => d.kunci === jenis.kunci(subjek)));
  return ada ? <TandaDraf /> : null;
}
