import type { TiketDTO } from "@/lib/schemas/antrean/anjungan";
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

export function rincianTiket(t: TiketDTO): [label: string, nilai: string][] {
  const tanggal = teksTanggal(t.tanggal);
  const jam = t.jamPraktik && teksJam(`${t.jamPraktik.mulai}–${t.jamPraktik.selesai}`);
  const baris: [string, string | null][] = [
    ["Loket", namaTempat(t)],
    ["Nama", t.nama ?? "Pasien baru"],
    ["Poliklinik", t.poli],
    ["Dokter", t.dokter],
    jam ? ["Jadwal", `${tanggal}, ${jam}`] : ["Tanggal", tanggal],
    ["Penjamin", teksPenjamin(t)],
  ];
  return baris.filter((b): b is [string, string] => b[1] !== null);
}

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

export function arahanTiket(t: TiketDTO): Arahan {
  switch (t.tujuan?.jenis) {
    case "Loket":
      return arahanLoket(t, t.tujuan.nama);
    case "Poli":
      return arahanPoli(t, t.tujuan.nama);
    case "Farmasi":
      return {
        tujuan: "farmasi",
        judul: "Ke loket farmasi",
        isi: "Pemeriksaan sudah selesai. Tunggu obat Anda disiapkan.",
      };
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
