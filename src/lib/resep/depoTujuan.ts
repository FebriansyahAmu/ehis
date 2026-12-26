const DEPO_UNIT: Record<string, string> = { IGD: "Depo IGD", "Rawat Inap": "Depo Rawat Inap" };
const DEPO_POLI = "Apotek Rawat Jalan";

export function depoTujuan<D extends { nama: string }>(tersedia: readonly D[], dipilih: string | null, unit: string): D | null {
  const bernama = (nama: string | null) => tersedia.find((d) => d.nama === nama);
  return bernama(dipilih) ?? bernama(DEPO_UNIT[unit] ?? DEPO_POLI) ?? (tersedia.length === 1 ? tersedia[0] : null);
}
