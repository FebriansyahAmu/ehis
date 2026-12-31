import { ruangIntensif, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";

export interface Perpindahan {
  selesaiAt: Date | null;
  dariKelas: string | null;
  keKelas: string | null;
}

function terakhirMasuk(pindah: readonly Perpindahan[], mulaiDirawat: Date, termasuk: (kelas: string | null) => boolean): Date {
  const masuk = pindah
    .filter(({ dariKelas, keKelas }) => termasuk(keKelas) && !termasuk(dariKelas))
    .flatMap(({ selesaiAt }) => (selesaiAt ? [selesaiAt.getTime()] : []));
  return masuk.length > 0 ? new Date(Math.max(...masuk)) : mulaiDirawat;
}

export const waktuMasukIntensif = (pindah: readonly Perpindahan[], mulaiDirawat: Date): Date => terakhirMasuk(pindah, mulaiDirawat, ruangIntensif);

export const waktuMasukJenis = (pindah: readonly Perpindahan[], mulaiDirawat: Date, jenis: JenisIntensif): Date =>
  terakhirMasuk(pindah, mulaiDirawat, (kelas) => kelas === jenis);
