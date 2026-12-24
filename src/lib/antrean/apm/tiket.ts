import type { TiketDTO } from "@/lib/schemas/antrean/anjungan";
import type { TiketFarmasiDTO } from "@/lib/schemas/antrean/anjunganFarmasi";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";

const SUDAH_DIPANGGIL: readonly StatusAntrean[] = [
  "DipanggilAdmisi",
  "DilayaniAdmisi",
  "DipanggilPoli",
  "DilayaniPoli",
  "DipanggilFarmasi",
  "DilayaniFarmasi",
];

export interface Arahan {
  tujuan: "loket" | "poli" | "farmasi" | "selesai";
  judul: string;
  isi: string;
}

export type BarisRincian = readonly [label: string, nilai: string];

export const barisBerisi = (baris: readonly (readonly [string, string | null])[]): BarisRincian[] =>
  baris.filter((b): b is BarisRincian => b[1] !== null);

export const sebutPoli = (nama: string) => (/^(poli|klinik)/i.test(nama) ? nama : `Poli ${nama}`);

export const teksJam = (jam: string) => jam.replaceAll(":", ".").replace(/\s*–\s*/, "–");

export const teksTanggal = (kunci: string) =>
  new Date(`${kunci}T00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

export const teksPenjamin = ({ caraBayar }: Pick<TiketDTO, "caraBayar">) =>
  caraBayar === "BPJS" ? "BPJS Kesehatan" : "Umum";

const loketTujuan = ({ tujuan }: TiketDTO) => (tujuan?.jenis === "Loket" ? tujuan : null);

function namaTempat(t: TiketDTO): string | null {
  const loket = loketTujuan(t);
  if (!loket) return null;
  if (!loket.pos) return loket.nama;
  return loket.pos.startsWith(loket.nama) ? loket.pos : `${loket.nama}, ${loket.pos}`;
}

export function labelNomor(t: TiketDTO): string {
  const loket = loketTujuan(t);
  return loket && !t.poli ? `Nomor antrean ${loket.nama}` : "Nomor antrean";
}

export function rincianTiket(t: TiketDTO): BarisRincian[] {
  const tanggal = teksTanggal(t.tanggal);
  const jam = t.jamPraktik && teksJam(`${t.jamPraktik.mulai}–${t.jamPraktik.selesai}`);
  return barisBerisi([
    ["Loket", namaTempat(t)],
    ["Nama", t.nama ?? "Pasien baru"],
    ["Poliklinik", t.poli],
    ["Dokter", t.dokter],
    jam ? ["Jadwal", `${tanggal}, ${jam}`] : ["Tanggal", tanggal],
    ["Penjamin", teksPenjamin(t)],
    ["Kode booking", t.kodebooking],
  ]);
}

export const rincianFarmasi = ({ nama, poli, dokter, tanggal, kodebooking }: TiketFarmasiDTO): BarisRincian[] =>
  barisBerisi([
    ["Nama", nama],
    ["Poliklinik", poli],
    ["Dokter", dokter],
    ["Tanggal", teksTanggal(tanggal)],
    ["Kode booking", kodebooking],
  ]);

function tugasLoket({ nama, poli, caraBayar }: TiketDTO): string {
  if (!nama) return `Petugas akan mengisi data Anda${poli ? "" : " dan membantu memilih poliklinik"}.`;
  const tugas = caraBayar === "BPJS" ? "memeriksa rujukan" : "melengkapi data";
  return `Petugas akan ${tugas} Anda sebelum Anda ke ${poli ? sebutPoli(poli) : "poliklinik"}.`;
}

function arahanLoket(t: TiketDTO, loket: string): Arahan {
  if (SUDAH_DIPANGGIL.includes(t.status)) {
    return { tujuan: "loket", judul: `Segera ke ${loket}`, isi: "Nomor Anda sudah dipanggil petugas." };
  }
  const siapkan = t.caraBayar === "BPJS" ? "KTP, kartu BPJS, dan surat rujukan atau surat kontrol" : "KTP";
  return { tujuan: "loket", judul: `Tunggu dipanggil di ${loket}`, isi: `${tugasLoket(t)} Siapkan ${siapkan}.` };
}

function arahanPoli(t: TiketDTO, nama: string): Arahan {
  const poli = sebutPoli(nama);
  return SUDAH_DIPANGGIL.includes(t.status)
    ? { tujuan: "poli", judul: `Segera ke ${poli}`, isi: "Nomor Anda sudah dipanggil." }
    : {
        tujuan: "poli",
        judul: `Langsung ke ruang tunggu ${poli}`,
        isi: "Tunggu sampai nomor Anda dipanggil. Tidak perlu ke loket admisi.",
      };
}

export const arahanFarmasi = (status: StatusAntrean): Arahan =>
  status === "DipanggilFarmasi"
    ? { tujuan: "farmasi", judul: "Segera ke loket farmasi", isi: "Nomor Anda sudah dipanggil petugas." }
    : {
        tujuan: "farmasi",
        judul: "Tunggu di ruang tunggu farmasi",
        isi: "Nomor Anda dipanggil saat obatnya siap, jadi urutannya bisa berbeda dengan urutan nomor.",
      };

export function arahanTiket(t: TiketDTO): Arahan {
  switch (t.tujuan?.jenis) {
    case "Loket":
      return arahanLoket(t, t.tujuan.nama);
    case "Poli":
      return arahanPoli(t, t.tujuan.nama);
    case "AnjunganFarmasi":
      return {
        tujuan: "farmasi",
        judul: "Ambil nomor di anjungan farmasi",
        isi: "Pemeriksaan sudah selesai. Masukkan kode booking Anda di sana.",
      };
    case "Farmasi":
      return arahanFarmasi(t.status);
    default:
      return {
        tujuan: "selesai",
        judul: "Kunjungan ini sudah selesai",
        isi: "Bila masih ada yang diperlukan, tanyakan ke petugas loket admisi.",
      };
  }
}

export function perkiraanLayan(estimasiAt: string | null, kini: number): number | null {
  const waktu = estimasiAt === null ? NaN : Date.parse(estimasiAt);
  return waktu > kini ? waktu : null;
}
