export const SEBAB_DARURAT = ["kondisi_gawat", "diminta", "menggantikan", "lainnya"] as const;
export type SebabDarurat = (typeof SEBAB_DARURAT)[number];

export const LABEL_SEBAB: Record<SebabDarurat, { label: string; ket: string }> = {
  kondisi_gawat: { label: "Kondisi gawat", ket: "Pasien perlu ditolong sekarang" },
  diminta: { label: "Diminta dokter", ket: "Oleh DPJP atau dokter jaga" },
  menggantikan: { label: "Menggantikan petugas", ket: "Jadwal atau unit kerja belum diperbarui" },
  lainnya: { label: "Lainnya", ket: "Tuliskan alasannya" },
};

export const MODE_AKSES = ["catat", "tegakkan"] as const;
export type ModeAkses = (typeof MODE_AKSES)[number];
