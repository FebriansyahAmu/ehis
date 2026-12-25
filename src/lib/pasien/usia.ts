export function usiaTahun(tanggalLahir: string | null | undefined, hariIni: string): number | null {
  const lahir = tanggalLahir?.slice(0, 10) ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lahir)) return null;
  const belumUlangTahun = hariIni.slice(5) < lahir.slice(5);
  return Math.max(0, Number(hariIni.slice(0, 4)) - Number(lahir.slice(0, 4)) - Number(belumUlangTahun));
}
