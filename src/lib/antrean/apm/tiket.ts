// Aturan anjungan sesudah nomor diketahui: boleh check-in atau tidak, pasien harus ke mana, dan
// jam apa yang jujur ditampilkan. Murni: waktu & daftar antrean dikirim pemanggil.

import { samaLoket } from "../loketAntrean";
import { DOKTER_ONSITE } from "../onsiteMock";
import type { AntreanRecord } from "../types";
import { normalKode } from "./isian";

export type HasilBooking =
  | { jenis: "tidakDitemukan" }
  | { jenis: "tanggalLain"; tanggal: string }
  | { jenis: "batal" }
  | { jenis: "selesai" }
  /** Sudah pernah check-in: tiketnya boleh dilihat dan dicetak lagi. */
  | { jenis: "sudahCheckin"; rec: AntreanRecord }
  | { jenis: "siap"; rec: AntreanRecord };

/** Periksa kode booking. `hariIni` = teks tanggal seperti `AntreanRecord.tanggal`. */
export function periksaBooking(kode: string, daftar: readonly AntreanRecord[], hariIni: string): HasilBooking {
  const dicari = normalKode(kode);
  const rec = daftar.find((r) => normalKode(r.kodebooking) === dicari);
  if (!rec) return { jenis: "tidakDitemukan" };
  if (rec.status === "Batal" || rec.status === "TidakHadir") return { jenis: "batal" };
  if (rec.status === "Selesai") return { jenis: "selesai" };
  if (rec.tanggal !== hariIni) return { jenis: "tanggalLain", tanggal: rec.tanggal };
  return rec.status === "Booked" ? { jenis: "siap", rec } : { jenis: "sudahCheckin", rec };
}

/** Antrean hari ini yang belum selesai milik satu pasien; booking yang belum check-in didahulukan. */
export function antreanPasien(nik: string, daftar: readonly AntreanRecord[], hariIni: string): AntreanRecord | undefined {
  const milik = daftar.filter((r) => r.pasien.nik === nik && r.tanggal === hariIni && !["Batal", "TidakHadir", "Selesai"].includes(r.status));
  return milik.find((r) => r.status === "Booked") ?? milik[0];
}

/** Berapa orang yang lebih dulu menunggu di antrean loket yang sama. */
export const orangDiDepan = (rec: AntreanRecord, daftar: readonly AntreanRecord[]): number =>
  daftar.filter((r) => r.status === "MenungguAdmisi" && samaLoket(r.loket, rec.loket) && r.kodebooking !== rec.kodebooking && r.createdAt <= rec.createdAt).length;

/** "Jantung" → "Poli Jantung"; nama yang sudah memuat kata poli dibiarkan. */
export const sebutPoli = (nama: string) => (/^poli/i.test(nama) ? nama : `Poli ${nama}`);

export interface Arahan {
  tujuan: "admisi" | "poli" | "farmasi";
  judul: string;
  isi: string;
}

/** Ke mana pasien harus pergi sekarang, menurut tahap antreannya. `loket` = nama loket tempat ia mengantre. */
export function arahanTiket(rec: AntreanRecord, loket = "loket admisi"): Arahan {
  switch (rec.status) {
    case "DipanggilAdmisi":
    case "DilayaniAdmisi":
      return { tujuan: "admisi", judul: "Segera ke loket admisi", isi: "Nomor Anda sudah dipanggil petugas loket admisi." };
    case "MenungguPoli":
      if (rec.caraBayar === "BPJS" && !rec.noRujukan) {
        return {
          tujuan: "admisi",
          judul: "Ke loket admisi dulu",
          isi: `Rujukan BPJS Anda belum tercatat. Petugas akan memeriksanya sebelum Anda ke ${sebutPoli(rec.poli)}.`,
        };
      }
      return { tujuan: "poli", judul: `Langsung ke ruang tunggu ${sebutPoli(rec.poli)}`, isi: "Tunggu sampai nomor Anda dipanggil. Tidak perlu ke loket admisi." };
    case "DilayaniPoli":
      return { tujuan: "poli", judul: `Segera ke ${sebutPoli(rec.poli)}`, isi: "Nomor Anda sudah dipanggil." };
    case "MenungguFarmasi":
      return { tujuan: "farmasi", judul: "Ke loket farmasi", isi: "Pemeriksaan sudah selesai. Tunggu obat Anda disiapkan." };
    default: {
      const siapkan = ["KTP", ...(rec.caraBayar === "BPJS" ? ["kartu BPJS", ...(rec.noRujukan ? [] : ["surat rujukan"])] : [])];
      return {
        tujuan: "admisi",
        judul: `Tunggu dipanggil di ${loket}`,
        isi: `${rec.poli ? "Petugas akan melengkapi data Anda sebelum ke poliklinik." : "Petugas akan mengisi data Anda dan membantu memilih poliklinik."} Siapkan ${new Intl.ListFormat("id-ID").format(siapkan)}.`,
      };
    }
  }
}

/** Perkiraan jam dilayani; yang sudah lewat tidak ditampilkan (jam praktik yang dipakai). */
export function perkiraanLayan(rec: AntreanRecord, kini: number): number | null {
  return rec.estimasiDilayani !== undefined && rec.estimasiDilayani > kini ? rec.estimasiDilayani : null;
}

/** "08:00 – 12:00" → "08.00–12.00", sama dengan jam di kepala layar dan di Display. */
export const teksJam = (jam: string) => jam.replaceAll(":", ".").replace(/\s*–\s*/, "–");

export function jamPraktik(kodedokter: string | undefined): string | null {
  const dokter = DOKTER_ONSITE.find((d) => d.kode === kodedokter);
  return dokter ? teksJam(dokter.jamPraktik) : null;
}
