import type { KunjunganListItemDTO } from "@/lib/api/kunjungan";

interface TeksPembatalan {
  layanan: string;
  alasan: readonly [string, ...string[]];
  akibat: string;
}

const RAWAT_JALAN: TeksPembatalan = {
  layanan: "Rawat jalan",
  alasan: ["Pasien tidak datang", "Pasien pulang sebelum dilayani", "Salah daftar", "Pindah ke poli atau hari lain"],
  akibat: "Antreannya ikut dihentikan. Bila pasien datang lagi, daftarkan kunjungan baru.",
};

const PER_UNIT: Partial<Record<string, TeksPembatalan>> = {
  RawatJalan: RAWAT_JALAN,
  IGD: {
    layanan: "IGD",
    alasan: ["Pasien pulang sebelum ditangani", "Dibawa ke rumah sakit lain", "Pindah ke poliklinik", "Salah daftar"],
    akibat: "Pasien tidak tampil lagi di IGD. Bila tetap perlu ditangani, daftarkan kunjungan baru di loket.",
  },
  RawatInap: {
    layanan: "Rawat inap",
    alasan: ["Pasien batal dirawat inap", "Dirawat di rumah sakit lain", "Tempat tidur tidak tersedia", "Salah daftar"],
    akibat:
      "Tempat tidur yang dipesan kembali tersedia, dan surat perintah rawat inapnya bisa didaftarkan ulang di admisi.",
  },
};

export const teksPembatalan = ({ unit }: Pick<KunjunganListItemDTO, "unit">): TeksPembatalan =>
  PER_UNIT[unit] ?? RAWAT_JALAN;
