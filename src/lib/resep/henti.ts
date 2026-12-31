export const ALASAN_HENTI = [
  "TerapiSelesai", "GantiObat", "EfekSamping", "Alergi", "Kontraindikasi", "Interaksi", "Duplikasi", "Ditunda", "Lainnya",
] as const;
export type AlasanHenti = (typeof ALASAN_HENTI)[number];

export const LABEL_HENTI: Record<AlasanHenti, string> = {
  TerapiSelesai: "Terapi selesai",
  GantiObat: "Diganti obat atau dosis lain",
  EfekSamping: "Efek samping",
  Alergi: "Alergi",
  Kontraindikasi: "Kontraindikasi atau hasil lab",
  Interaksi: "Interaksi obat",
  Duplikasi: "Sudah ada obat yang sama",
  Ditunda: "Ditunda, dinilai lagi nanti",
  Lainnya: "Alasan lain",
};

const SEBELUM_SERAH = ["Menunggu", "Diterima", "Ditelaah", "Siap Diserahkan"];
const SUDAH_SERAH = "Selesai";

export const labelHenti = (alasan: string | null): string => LABEL_HENTI[alasan as AlasanHenti] ?? alasan ?? "";

export const sudahDiserahkan = (statusResep: string): boolean => statusResep === SUDAH_SERAH;

export const resepBerlaku = (statusResep: string): boolean => sudahDiserahkan(statusResep) || SEBELUM_SERAH.includes(statusResep);

export const dipakaiPasien = (
  statusResep: string, { henti, diberikan }: { henti: { sebelumSerah: boolean } | null; diberikan?: boolean },
): boolean => !!diberikan || (resepBerlaku(statusResep) && !henti?.sebelumSerah);

export function halanganHenti({ rawatInap, isObatPulang, status }: { rawatInap: boolean; isObatPulang: boolean; status: string }): string | null {
  if (!rawatInap) return "Hanya obat pasien di ruang rawat inap yang dihentikan atau dilanjutkan di sini";
  if (isObatPulang) return "Obat pulang tidak dihentikan atau dilanjutkan di sini. Batalkan resepnya bila tidak jadi dibawa pulang";
  return resepBerlaku(status) ? null : "Resep obat ini sudah tidak berlaku";
}

const TAHAP: Record<string, string> = {
  Menunggu: "Menunggu diterima Farmasi",
  Diterima: "Sedang ditelaah Farmasi",
  Ditelaah: "Sedang disiapkan Farmasi",
  "Siap Diserahkan": "Siap diambil di Farmasi",
  Selesai: "Sudah diserahkan",
  Dikembalikan: "Dikembalikan Farmasi ke dokter",
  Dibatalkan: "Resep dibatalkan",
};

export const tahapFarmasi = (statusResep: string): string => TAHAP[statusResep] ?? statusResep;
