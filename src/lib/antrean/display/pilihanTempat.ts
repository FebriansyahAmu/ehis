import type { TempatDisplayDTO } from "@/lib/schemas/antrean/display";

export interface PilihanTempat {
  berlaku: string[];
  hilang: number;
}

export function periksaPilihan(
  dipilih: readonly string[],
  daftar: readonly Pick<TempatDisplayDTO, "id">[] | null,
): PilihanTempat {
  if (!daftar) return { berlaku: [...dipilih], hilang: 0 };
  const berlaku = dipilih.filter((id) => daftar.some((t) => t.id === id));
  return { berlaku, hilang: dipilih.length - berlaku.length };
}

const semuaHilang = ({ berlaku, hilang }: PilihanTempat): boolean => hilang > 0 && berlaku.length === 0;

export const saringanLayar = (dipilih: readonly string[], pilihan: PilihanTempat): readonly string[] =>
  semuaHilang(pilihan) ? dipilih : pilihan.berlaku;

export function pesanPilihanHilang(pilihan: PilihanTempat, tempat: string): string | null {
  if (pilihan.hilang === 0) return null;
  return semuaHilang(pilihan)
    ? `Pilihan ${tempat} layar ini sudah tidak ada, jadi belum ada panggilan yang tampil. Pilih lagi di Atur tampilan.`
    : `${pilihan.hilang} pilihan ${tempat} layar ini sudah tidak ada. Pilih lagi di Atur tampilan.`;
}
