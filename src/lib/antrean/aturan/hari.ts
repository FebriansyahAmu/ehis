export const HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"] as const;

export const namaHari = (hari: number): string => HARI[hari - 1] ?? "";

export const hariLokal = (tanggal: Date): number => tanggal.getDay() || HARI.length;
