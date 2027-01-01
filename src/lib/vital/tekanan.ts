export function tekananRataRata(sistolik: number | null, diastolik: number | null): number | null {
  if (!sistolik || !diastolik) return null;
  return Math.round((sistolik + 2 * diastolik) / 3);
}

export const tulisTekanan = ({ tdSistolik, tdDiastolik }: { tdSistolik: number | null; tdDiastolik: number | null }): string | null =>
  tdSistolik === null ? null : `${tdSistolik}/${tdDiastolik ?? "palpasi"}`;
