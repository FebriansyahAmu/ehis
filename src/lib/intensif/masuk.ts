import { ruangIntensif } from "@/lib/ruangan/jenisRuangan";

export interface Perpindahan {
  selesaiAt: Date | null;
  dariKelas: string | null;
  keKelas: string | null;
}

export function waktuMasukIntensif(pindah: readonly Perpindahan[], mulaiDirawat: Date): Date {
  const masuk = pindah
    .filter(({ dariKelas, keKelas }) => ruangIntensif(keKelas) && !ruangIntensif(dariKelas))
    .flatMap(({ selesaiAt }) => (selesaiAt ? [selesaiAt.getTime()] : []));
  return masuk.length > 0 ? new Date(Math.max(...masuk)) : mulaiDirawat;
}
