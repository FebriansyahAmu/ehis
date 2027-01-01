interface Tekanan {
  tdSistolik: number | null;
  tdDiastolik: number | null;
}

export interface TekananArteriRata {
  nilai: number;
  asal: "Arteri" | "Terhitung";
}

export function tekananRataRata(sistolik: number | null, diastolik: number | null): number | null {
  if (!sistolik || !diastolik) return null;
  return Math.round((sistolik + 2 * diastolik) / 3);
}

export function mapDari({ tdSistolik, tdDiastolik, mapArteri }: Tekanan & { mapArteri?: number }): TekananArteriRata | null {
  if (mapArteri !== undefined) return { nilai: mapArteri, asal: "Arteri" };
  const nilai = tekananRataRata(tdSistolik, tdDiastolik);
  return nilai === null ? null : { nilai, asal: "Terhitung" };
}

export const tulisTekanan = ({ tdSistolik, tdDiastolik }: Tekanan): string | null =>
  tdSistolik === null ? null : `${tdSistolik}/${tdDiastolik ?? "palpasi"}`;
