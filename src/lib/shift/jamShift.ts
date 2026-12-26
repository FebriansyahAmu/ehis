import { tambahHari } from "@/lib/sep/pulangSep";

export const SHIFT = ["Pagi", "Siang", "Malam"] as const;
export type Shift = (typeof SHIFT)[number];

export type AturanShift = Readonly<Record<Shift, string>>;

export interface Dinas {
  tanggal: string;
  shift: Shift;
}

export const ATURAN_BAWAAN: AturanShift = { Pagi: "07:00", Siang: "15:00", Malam: "22:00" };

const SEHARI = 1440;
const LAMA_MINIMAL = 240;
const PAGI_PALING_AWAL = "04:00";
const PAGI_PALING_AKHIR = "09:00";
const MALAM_PALING_AWAL = "16:00";
const POLA_JAM = /^([01]\d|2[0-3]):[0-5]\d$/;

const menit = (jam: string): number => Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3, 5));

export function geserJam(jam: string, selisih: number): string {
  const m = (((menit(jam) + selisih) % SEHARI) + SEHARI) % SEHARI;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export const akhirShift = (aturan: AturanShift, shift: Shift): string =>
  aturan[SHIFT[(SHIFT.indexOf(shift) + 1) % SHIFT.length]];

export const lamaShift = (aturan: AturanShift, shift: Shift): number =>
  (menit(akhirShift(aturan, shift)) - menit(aturan[shift]) + SEHARI) % SEHARI;

export function galatAturan(aturan: AturanShift): Partial<Record<Shift, string>> {
  const galat: Partial<Record<Shift, string>> = {};
  for (const shift of SHIFT) if (!POLA_JAM.test(aturan[shift])) galat[shift] = "Isi jam mulai";
  if (Object.keys(galat).length > 0) return galat;
  if (aturan.Pagi < PAGI_PALING_AWAL) galat.Pagi = `Paling awal ${PAGI_PALING_AWAL}`;
  if (aturan.Pagi > PAGI_PALING_AKHIR) galat.Pagi = `Paling akhir ${PAGI_PALING_AKHIR}`;
  if (aturan.Siang <= aturan.Pagi) galat.Siang = "Harus sesudah shift Pagi";
  if (aturan.Malam < MALAM_PALING_AWAL) galat.Malam = `Paling awal ${MALAM_PALING_AWAL}`;
  if (aturan.Malam <= aturan.Siang) galat.Malam = "Harus sesudah shift Siang";
  for (const shift of SHIFT) {
    if (!galat[shift] && lamaShift(aturan, shift) < LAMA_MINIMAL) galat[shift] = `Shift ini kurang dari ${LAMA_MINIMAL / 60} jam`;
  }
  return galat;
}

export function aturanDari(profil: Partial<Record<Shift, { mulai?: string }>> | null | undefined): AturanShift {
  const aturan = Object.fromEntries(SHIFT.map((s) => [s, profil?.[s]?.mulai ?? ""])) as Record<Shift, string>;
  return Object.keys(galatAturan(aturan)).length === 0 ? aturan : ATURAN_BAWAAN;
}

export const lengkapiSelesai = (aturan: AturanShift): Record<Shift, { mulai: string; selesai: string }> => ({
  Pagi: { mulai: aturan.Pagi, selesai: geserJam(aturan.Siang, -1) },
  Siang: { mulai: aturan.Siang, selesai: geserJam(aturan.Malam, -1) },
  Malam: { mulai: aturan.Malam, selesai: geserJam(aturan.Pagi, -1) },
});

export function dinasPada(aturan: AturanShift, waktu: string): Dinas {
  const tanggal = waktu.slice(0, 10);
  const jam = waktu.slice(11, 16);
  if (jam < aturan.Pagi) return { tanggal: tambahHari(tanggal, -1), shift: "Malam" };
  if (jam < aturan.Siang) return { tanggal, shift: "Pagi" };
  return { tanggal, shift: jam < aturan.Malam ? "Siang" : "Malam" };
}

export const shiftPada = (aturan: AturanShift, jam: string): Shift => dinasPada(aturan, `2000-01-02T${jam}`).shift;

export const rentangDinas = (aturan: AturanShift, { tanggal, shift }: Dinas): { mulai: string; akhir: string } => ({
  mulai: `${tanggal}T${aturan[shift]}`,
  akhir: `${shift === "Malam" ? tambahHari(tanggal, 1) : tanggal}T${akhirShift(aturan, shift)}`,
});
