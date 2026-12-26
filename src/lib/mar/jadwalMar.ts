import { tambahHari } from "@/lib/sep/pulangSep";

export const SHIFT_MAR = ["Pagi", "Siang", "Malam"] as const;
export type ShiftMar = (typeof SHIFT_MAR)[number];

export interface Dinas {
  tanggal: string;
  shift: ShiftMar;
}

export type JenisJadwal = "terjadwal" | "tanpaJam" | "prn";

export interface ObatMar {
  signa: string;
  dipesan: string;
  diserahkan?: string;
  akhir?: { pada: string };
}

export interface Pemberian extends Dinas {
  jadwal: string;
  status: string;
  waktuPemberian?: string;
  catatan?: string;
  menggantikan?: string;
}

const JAM_DINAS: Record<ShiftMar, { terawal: string; mulai: string; akhir: string; terakhir: string }> = {
  Pagi: { terawal: "05:00", mulai: "07:00", akhir: "15:00", terakhir: "19:00" },
  Siang: { terawal: "13:00", mulai: "15:00", akhir: "22:00", terakhir: "02:00" },
  Malam: { terawal: "20:00", mulai: "22:00", akhir: "07:00", terakhir: "11:00" },
};

const JAM_MINUM: Record<number, readonly string[]> = {
  1: ["08:00"],
  2: ["08:00", "20:00"],
  3: ["08:00", "16:00", "22:00"],
  4: ["06:00", "12:00", "18:00", "00:00"],
  5: ["06:00", "10:00", "14:00", "18:00", "22:00"],
  6: ["04:00", "08:00", "12:00", "16:00", "20:00", "00:00"],
};

const TOLERANSI_MENIT = 5;

export const menitDari = (waktu: string): number => Date.parse(`${waktu}Z`) / 60_000;

export const waktuNyata = ({ tanggal, shift }: Dinas, jam: string): string =>
  `${jam >= JAM_DINAS[shift].terawal ? tanggal : tambahHari(tanggal, 1)}T${jam}`;

export const rentangShift = (dinas: Dinas): { mulai: string; akhir: string } => ({
  mulai: waktuNyata(dinas, JAM_DINAS[dinas.shift].mulai),
  akhir: waktuNyata(dinas, JAM_DINAS[dinas.shift].akhir),
});

export function dinasPada(kini: string): Dinas {
  const tanggal = kini.slice(0, 10);
  const jam = kini.slice(11, 16);
  if (jam < JAM_DINAS.Pagi.mulai) return { tanggal: tambahHari(tanggal, -1), shift: "Malam" };
  if (jam < JAM_DINAS.Siang.mulai) return { tanggal, shift: "Pagi" };
  return { tanggal, shift: jam < JAM_DINAS.Malam.mulai ? "Siang" : "Malam" };
}

export function jadwalObat(signa: string): { jenis: JenisJadwal; jam: readonly string[] } {
  if (/k\/p|prn|(bila|jika) perlu/i.test(signa)) return { jenis: "prn", jam: [] };
  const kali = /titrasi|kontinu|drip/i.test(signa) ? 0 : Number(/^\s*(\d+)\s*(?:[×x]|dd)/i.exec(signa)?.[1] ?? 0);
  const jam = JAM_MINUM[kali];
  return jam ? { jenis: "terjadwal", jam } : { jenis: "tanpaJam", jam: [] };
}

export const urutJam = (shift: ShiftMar, jam: Iterable<string>): string[] => {
  const dinas: Dinas = { tanggal: "2000-01-01", shift };
  return [...new Set(jam)].sort((a, b) => waktuNyata(dinas, a).localeCompare(waktuNyata(dinas, b)));
};

export const jamShift = (signa: string, shift: ShiftMar): string[] =>
  urutJam(shift, jadwalObat(signa).jam.filter((jam) => dinasPada(`2000-01-01T${jam}`).shift === shift));

const sudahBerakhir = ({ akhir }: ObatMar, waktu: string): boolean => !!akhir && waktu >= akhir.pada;

export const dosisBerakhir = (obat: ObatMar, dinas: Dinas, jam: string): boolean => sudahBerakhir(obat, waktuNyata(dinas, jam));

export const jamWajib = (obat: ObatMar, dinas: Dinas): string[] =>
  jamShift(obat.signa, dinas.shift).filter((jam) => waktuNyata(dinas, jam) >= obat.dipesan && !dosisBerakhir(obat, dinas, jam));

export const sebelumResep = ({ dipesan }: ObatMar, dinas: Dinas): boolean => rentangShift(dinas).akhir <= dipesan;

export const sesudahBerakhir = (obat: ObatMar, dinas: Dinas): boolean => sudahBerakhir(obat, rentangShift(dinas).mulai);

export const perluSumber = ({ diserahkan }: ObatMar, dinas: Dinas, jam: string): boolean =>
  diserahkan === undefined || waktuNyata(dinas, jam) < diserahkan;

export function halanganCatat(dinas: Dinas, kini: string): string | null {
  if (kini < waktuNyata(dinas, JAM_DINAS[dinas.shift].terawal)) return `Shift ${dinas.shift} belum mulai`;
  const { akhir } = rentangShift(dinas);
  if (kini > `${tambahHari(akhir.slice(0, 10), 1)}${akhir.slice(10)}`) {
    return "Sudah lewat 24 jam sejak shift berakhir, catatannya hanya bisa dibaca";
  }
  return null;
}

export function galatWaktu(dinas: Dinas, jam: string | undefined, kini: string): string | null {
  if (!jam) return "Isi jam pemberian";
  const nyata = waktuNyata(dinas, jam);
  if (nyata > waktuNyata(dinas, JAM_DINAS[dinas.shift].terakhir)) return `Jam ini terlalu jauh dari shift ${dinas.shift}`;
  return menitDari(nyata) > menitDari(kini) + TOLERANSI_MENIT ? "Jam pemberian belum lewat" : null;
}

const sesudahAkhir = ({ akhir }: ObatMar, waktu: string): boolean => !!akhir && waktu > akhir.pada;

export function peringatanWaktu(dinas: Dinas, jam: string, obat: ObatMar): string | null {
  const nyata = waktuNyata(dinas, jam);
  const { mulai, akhir } = rentangShift(dinas);
  if (sesudahAkhir(obat, nyata)) return "sesudah obatnya berakhir";
  if (nyata < obat.dipesan) return "sebelum resepnya dibuat";
  return nyata < mulai || nyata > akhir ? `di luar jam shift ${dinas.shift}` : null;
}

export function galatBerakhir(p: Pemberian, obat: ObatMar): string | null {
  const jam = obat.akhir?.pada.slice(11);
  if (p.status !== "Diberikan") {
    return !p.menggantikan && dosisBerakhir(obat, p, p.jadwal) ? `Obat ini berakhir pukul ${jam}, jadi dosis sesudahnya tidak perlu dicatat` : null;
  }
  return p.waktuPemberian && !p.catatan?.trim() && sesudahAkhir(obat, waktuNyata(p, p.waktuPemberian))
    ? `Obat ini berakhir pukul ${jam}. Bila terlanjur diberikan, tulis kejadiannya di catatan dan laporkan ke dokter`
    : null;
}

export function galatPemberian(p: Pemberian, obat: ObatMar, kini: string): string | null {
  const halangan = halanganCatat(p, kini);
  if (halangan) return halangan;
  if (sebelumResep(obat, p)) return "Obat ini baru diresepkan sesudah shift ini berakhir";
  if (jadwalObat(obat.signa).jenis === "terjadwal" && !jamShift(obat.signa, p.shift).includes(p.jadwal)) {
    return "Jam jadwalnya tidak ada di aturan pakai obat ini";
  }
  return (p.status === "Diberikan" ? galatWaktu(p, p.waktuPemberian, kini) : null) ?? galatBerakhir(p, obat);
}

export const kunciDosis = (p: Dinas & { resepItemId: string; jadwal: string }): string =>
  [p.resepItemId, p.tanggal, p.shift, p.jadwal].join("|");
