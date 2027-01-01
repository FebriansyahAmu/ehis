import type { KelompokUmur } from "@/lib/vital/batas";
import type { OpsiChip } from "./PilihanChip";

export type BagianGcs = "gcsEye" | "gcsVerbal" | "gcsMotor";

const urut = (arti: readonly string[]): OpsiChip[] => arti.map((ket, i) => ({ nilai: String(arti.length - i), label: String(arti.length - i), ket }));

const MATA = urut(["Spontan", "Dengan suara", "Dengan nyeri", "Tidak ada"]);

const UMUM: Record<BagianGcs, OpsiChip[]> = {
  gcsEye: MATA,
  gcsVerbal: urut(["Orientasi baik", "Bingung", "Kata tidak tepat", "Suara saja", "Tidak ada"]),
  gcsMotor: urut(["Ikut perintah", "Melokalisasi nyeri", "Menarik dari nyeri", "Fleksi abnormal", "Ekstensi", "Tidak ada"]),
};

const BAYI: Record<BagianGcs, OpsiChip[]> = {
  gcsEye: MATA,
  gcsVerbal: urut(["Mengoceh", "Menangis rewel", "Menangis karena nyeri", "Merintih", "Tidak ada"]),
  gcsMotor: urut(["Gerak spontan", "Menarik dari sentuhan", "Menarik dari nyeri", "Fleksi abnormal", "Ekstensi", "Tidak ada"]),
};

export const pilihanGcs = (kelompok: KelompokUmur | null): Record<BagianGcs, OpsiChip[]> =>
  kelompok === "neonatus" || kelompok === "bayi" ? BAYI : UMUM;
