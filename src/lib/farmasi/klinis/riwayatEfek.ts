import { alergiObat, type DasarCocok } from "@/lib/alergi/cocokAlergi";
import type { EfekSampingObatDTO } from "@/lib/schemas/farmasi/klinis";
import type { Kausalitas } from "./katalog";

export interface EfekCocok {
  efek: EfekSampingObatDTO;
  dasar: DasarCocok;
}

const BUKAN_PENYEBAB: Kausalitas = "Kemungkinan besar tidak";

export const masihDicurigai = (alergi: string | null, kausalitas: Kausalitas | null): boolean => !alergi && kausalitas !== BUKAN_PENYEBAB;

export function efekObat(obat: { nama: string; zatAktif?: readonly string[] }, riwayat: readonly EfekSampingObatDTO[]): EfekCocok[] {
  const daftar = riwayat.map((efek) => ({ efek, allergen: efek.obat, reactions: efek.gejala, zatAktif: efek.zatAktif, namaZat: efek.namaZat }));
  return alergiObat(obat, daftar).map(({ alergi: { efek }, dasar }) => ({ efek, dasar }));
}
