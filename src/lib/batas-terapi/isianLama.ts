const LABEL_LAMA: Record<string, string> = {
  pengambil_keputusan: "Yang memutuskan",
  terapi_diinginkan: "Terapi yang diinginkan",
  terapi_ditolak: "Terapi yang ditolak",
  tujuan_perawatan: "Tujuan perawatan",
  gejala_ditangani: "Gejala yang ditangani",
  kebutuhan_spiritual: "Kebutuhan spiritual",
  petugas_paliatif: "Petugas paliatif",
  dokter_dnr: "Dokter",
  tanggal_dnr: "Tanggal",
  catatan_dnr: "Catatan",
};

const tulis = (nilai: unknown): string => {
  const teks = Array.isArray(nilai) ? nilai.join(", ") : String(nilai ?? "");
  return teks.trim() === "-" ? "" : teks.trim();
};

export function bacaIsianLama(isian: unknown): { label: string; isi: string }[] {
  if (typeof isian !== "object" || isian === null) return [];
  const data = isian as Record<string, unknown>;
  return Object.entries(LABEL_LAMA).flatMap(([kunci, label]) => {
    const isi = tulis(data[kunci]);
    return isi ? [{ label, isi }] : [];
  });
}
