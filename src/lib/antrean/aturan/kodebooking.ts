const HURUF = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const PANJANG_ACAK = 6;

export function buatKodebooking(tanggal: string, acak: (batas: number) => number): string {
  const awal = tanggal.replaceAll("-", "").slice(2);
  const akhir = Array.from({ length: PANJANG_ACAK }, () => HURUF[acak(HURUF.length)]).join("");
  return `${awal}${akhir}`;
}
