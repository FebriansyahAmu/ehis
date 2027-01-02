import { tambahHari } from "@/lib/sep/pulangSep";
import {
  akhirShift, dinasPada as dinasMenurut, geserJam, rentangDinas, shiftPada, SHIFT, type AturanShift, type Dinas, type Shift,
} from "@/lib/shift/jamShift";

export type JenisJadwal = "terjadwal" | "tanpaJam" | "prn";

export interface ObatMar {
  signa: string;
  dipesan: string;
  diserahkan?: string;
  akhir?: { pada: string };
}

export interface Dosis extends Dinas {
  resepItemId: string;
  jadwal: string;
}

export interface Pemberian extends Dinas {
  jadwal: string;
  status: string;
  waktuPemberian?: string;
  catatan?: string;
  menggantikan?: string;
}

const JAM_MINUM: Record<number, readonly string[]> = {
  1: ["08:00"],
  2: ["08:00", "20:00"],
  3: ["08:00", "16:00", "22:00"],
  4: ["06:00", "12:00", "18:00", "00:00"],
  5: ["06:00", "10:00", "14:00", "18:00", "22:00"],
  6: ["04:00", "08:00", "12:00", "16:00", "20:00", "00:00"],
};

const TOLERANSI_MENIT = 5;
const LEBIH_AWAL_MENIT = 120;
const LEWAT_MENIT = 240;
const PINDAH_HARI: Readonly<Record<Shift, string>> = { Pagi: "00:00", Siang: "06:00", Malam: "14:00" };

export const menitDari = (waktu: string): number => Date.parse(`${waktu}Z`) / 60_000;

export function jadwalObat(signa: string): { jenis: JenisJadwal; jam: readonly string[] } {
  if (/k\/p|prn|(bila|jika) perlu/i.test(signa)) return { jenis: "prn", jam: [] };
  const kali = /titrasi|kontinu|drip/i.test(signa) ? 0 : Number(/^\s*(\d+)\s*(?:[×x]|dd)/i.exec(signa)?.[1] ?? 0);
  const jam = JAM_MINUM[kali];
  return jam ? { jenis: "terjadwal", jam } : { jenis: "tanpaJam", jam: [] };
}

const sudahBerakhir = ({ akhir }: ObatMar, waktu: string): boolean => !!akhir && waktu >= akhir.pada;

const sesudahAkhir = ({ akhir }: ObatMar, waktu: string): boolean => !!akhir && waktu > akhir.pada;

export const waktuNyata = ({ tanggal, shift }: Dinas, jam: string): string =>
  `${jam >= PINDAH_HARI[shift] ? tanggal : tambahHari(tanggal, 1)}T${jam}`;

export const kunciDosis = ({ resepItemId, jadwal, ...dinas }: Dosis): string => [resepItemId, waktuNyata(dinas, jadwal)].join("|");

export function buatJadwalMar(aturan: AturanShift) {
  const terawal = Object.fromEntries(SHIFT.map((s) => [s, geserJam(aturan[s], -LEBIH_AWAL_MENIT)])) as Record<Shift, string>;
  const terakhir = (shift: Shift) => geserJam(akhirShift(aturan, shift), LEWAT_MENIT);

  const dinasPada = (kini: string): Dinas => dinasMenurut(aturan, kini);

  const rentangShift = (dinas: Dinas) => rentangDinas(aturan, dinas);

  const dinasCatatan = ({ tanggal, shift, jadwal }: Omit<Dosis, "resepItemId">, signa = ""): Dinas =>
    jadwalObat(signa).jenis === "terjadwal" ? dinasPada(waktuNyata({ tanggal, shift }, jadwal)) : { tanggal, shift };

  const urutJam = (shift: Shift, jam: Iterable<string>): string[] => {
    const dinas: Dinas = { tanggal: "2000-01-01", shift };
    return [...new Set(jam)].sort((a, b) => waktuNyata(dinas, a).localeCompare(waktuNyata(dinas, b)));
  };

  const jamShift = (signa: string, shift: Shift): string[] =>
    urutJam(shift, jadwalObat(signa).jam.filter((jam) => shiftPada(aturan, jam) === shift));

  const dosisBerakhir = (obat: ObatMar, dinas: Dinas, jam: string): boolean => sudahBerakhir(obat, waktuNyata(dinas, jam));

  const jamWajib = (obat: ObatMar, dinas: Dinas): string[] =>
    jamShift(obat.signa, dinas.shift).filter((jam) => waktuNyata(dinas, jam) >= obat.dipesan && !dosisBerakhir(obat, dinas, jam));

  const sebelumResep = ({ dipesan }: ObatMar, dinas: Dinas): boolean => rentangShift(dinas).akhir <= dipesan;

  const sesudahBerakhir = (obat: ObatMar, dinas: Dinas): boolean => sudahBerakhir(obat, rentangShift(dinas).mulai);

  const perluSumber = ({ diserahkan }: ObatMar, dinas: Dinas, jam: string): boolean =>
    diserahkan === undefined || waktuNyata(dinas, jam) < diserahkan;

  function halanganCatat(dinas: Dinas, kini: string): string | null {
    if (kini < waktuNyata(dinas, terawal[dinas.shift])) return `Shift ${dinas.shift} belum mulai`;
    const { akhir } = rentangShift(dinas);
    if (kini > `${tambahHari(akhir.slice(0, 10), 1)}${akhir.slice(10)}`) {
      return "Sudah lewat 24 jam sejak shift berakhir, catatannya hanya bisa dibaca";
    }
    return null;
  }

  function galatWaktu(dinas: Dinas, jam: string | undefined, kini: string): string | null {
    if (!jam) return "Isi jam pemberian";
    const nyata = waktuNyata(dinas, jam);
    if (nyata < waktuNyata(dinas, terawal[dinas.shift]) || nyata > waktuNyata(dinas, terakhir(dinas.shift))) return `Jam ini terlalu jauh dari shift ${dinas.shift}`;
    return menitDari(nyata) > menitDari(kini) + TOLERANSI_MENIT ? "Jam pemberian belum lewat" : null;
  }

  function peringatanWaktu(dinas: Dinas, jam: string, obat: ObatMar): string | null {
    const nyata = waktuNyata(dinas, jam);
    const { mulai, akhir } = rentangShift(dinas);
    if (sesudahAkhir(obat, nyata)) return "sesudah obatnya berakhir";
    if (nyata < obat.dipesan) return "sebelum resepnya dibuat";
    return nyata < mulai || nyata > akhir ? `di luar jam shift ${dinas.shift}` : null;
  }

  function galatBerakhir(p: Pemberian, obat: ObatMar): string | null {
    const jam = obat.akhir?.pada.slice(11);
    if (p.status !== "Diberikan") {
      return !p.menggantikan && dosisBerakhir(obat, p, p.jadwal) ? `Obat ini berakhir pukul ${jam}, jadi dosis sesudahnya tidak perlu dicatat` : null;
    }
    return p.waktuPemberian && !p.catatan?.trim() && sesudahAkhir(obat, waktuNyata(p, p.waktuPemberian))
      ? `Obat ini berakhir pukul ${jam}. Bila terlanjur diberikan, tulis kejadiannya di catatan dan laporkan ke dokter`
      : null;
  }

  function galatPemberian(p: Pemberian, obat: ObatMar, kini: string): string | null {
    const halangan = halanganCatat(p, kini);
    if (halangan) return halangan;
    if (sebelumResep(obat, p)) return "Obat ini baru diresepkan sesudah shift ini berakhir";
    if (jadwalObat(obat.signa).jenis === "terjadwal" && !jamShift(obat.signa, p.shift).includes(p.jadwal)) {
      return "Jam jadwalnya tidak ada di aturan pakai obat ini";
    }
    return (p.status === "Diberikan" ? galatWaktu(p, p.waktuPemberian, kini) : null) ?? galatBerakhir(p, obat);
  }

  return {
    dinasPada, dinasCatatan, rentangShift, waktuNyata, urutJam, jamShift, dosisBerakhir, jamWajib, sebelumResep, sesudahBerakhir, perluSumber,
    halanganCatat, galatWaktu, peringatanWaktu, galatBerakhir, galatPemberian,
  };
}

export type JadwalMar = ReturnType<typeof buatJadwalMar>;
