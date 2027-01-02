export interface Disahkan {
  tanggal: string;
  perubahanAt: Date;
  createdAt: Date;
  dokter: string;
  ruanganNama: string;
}

export type KeadaanPengesahan = "Berjalan" | "Kosong" | "Belum" | "Berubah" | "Sah";

interface Lembar {
  perubahanAt: Date | null;
  disahkan: Disahkan | null;
  lengkap: boolean;
}

export function keadaanPengesahan({ perubahanAt, disahkan, lengkap }: Lembar): KeadaanPengesahan {
  if (!lengkap) return "Berjalan";
  if (!perubahanAt) return "Kosong";
  if (!disahkan) return "Belum";
  return disahkan.perubahanAt >= perubahanAt ? "Sah" : "Berubah";
}

export const perluDisahkan = (keadaan: KeadaanPengesahan): boolean => keadaan === "Belum" || keadaan === "Berubah";

export const pengesahanTerakhir = (daftar: readonly Disahkan[], tanggal: string): Disahkan | null =>
  daftar.filter((satu) => satu.tanggal === tanggal).reduce<Disahkan | null>((akhir, satu) => (akhir && akhir.createdAt > satu.createdAt ? akhir : satu), null);
