import { SEBELUM_POLI } from "@/lib/antrean/aturan/alur";
import { SEDANG_DILAYANI, SIAP_DIPANGGIL } from "@/lib/antrean/aturan/layanan";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import {
  STATUS_AKHIR,
  STATUS_DI_FARMASI,
  STATUS_DI_LOKET,
  STATUS_GUGUR,
  type LayananLoket,
  type StatusAntrean,
  type SumberAntrean,
} from "@/lib/schemas/antrean/nilai";
import type { SaringJenisPasien, SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";

const TUMPANG_TINDIH_MS = 10_000;
const MENIT = 60_000;

export type DaftarAntrean = ReadonlyMap<string, AntreanDTO>;

const versiTerbaru = (lama: AntreanDTO | undefined, baru: AntreanDTO): AntreanDTO =>
  lama && lama.version > baru.version ? lama : baru;

export function gabungAntrean(lama: DaftarAntrean, baru: readonly AntreanDTO[]): DaftarAntrean {
  if (baru.length === 0) return lama;
  const hasil = new Map(lama);
  for (const a of baru) hasil.set(a.id, versiTerbaru(lama.get(a.id), a));
  return hasil;
}

export const gantiAntrean = (lama: DaftarAntrean, baru: readonly AntreanDTO[]): DaftarAntrean =>
  new Map(baru.map((a) => [a.id, versiTerbaru(lama.get(a.id), a)]));

export function perubahanTerakhir(daftar: readonly AntreanDTO[], sebelumnya: string | null): string | null {
  return daftar.reduce<string | null>((t, a) => (t === null || a.updatedAt > t ? a.updatedAt : t), sebelumnya);
}

export const mulaiMuat = (terakhir: string): string =>
  new Date(Date.parse(terakhir) - TUMPANG_TINDIH_MS).toISOString();

function tingkat(status: StatusAntrean): number {
  if (STATUS_DI_LOKET.includes(status)) return 0;
  return STATUS_AKHIR.includes(status) ? 2 : 1;
}

export const urutkanPapan = (daftar: DaftarAntrean): AntreanDTO[] =>
  [...daftar.values()].sort(
    (a, b) =>
      tingkat(a.status) - tingkat(b.status) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );

export const sesuaiJenis = (daftar: AntreanDTO[], jenis: SaringJenisPasien): AntreanDTO[] =>
  jenis === "Semua" ? daftar : daftar.filter((a) => a.jenisPasien === jenis);

export const namaPasien = (a: AntreanDTO): string => a.pasien?.nama ?? "Pasien baru";
export const namaPoli = (a: AntreanDTO): string => a.poli?.nama ?? "Poli belum dipilih";
export const namaDokter = (a: AntreanDTO): string => a.dokter?.nama ?? "Dokter dipilih di loket";

export const SARING_STATUS = [
  { kunci: "semua", label: "Semua", status: [] },
  { kunci: "booking", label: "Belum check-in", status: ["Booked"] },
  { kunci: "menunggu", label: "Menunggu admisi", status: ["MenungguAdmisi"] },
  { kunci: "loket", label: "Di loket", status: ["DipanggilAdmisi", "DilayaniAdmisi"] },
  { kunci: "poli", label: "Di poli", status: ["MenungguPoli", "DipanggilPoli", "DilayaniPoli"] },
  { kunci: "farmasi", label: "Di farmasi", status: STATUS_DI_FARMASI },
  { kunci: "selesai", label: "Selesai", status: ["Selesai"] },
  { kunci: "gugur", label: "Batal / tidak hadir", status: STATUS_GUGUR },
] as const satisfies readonly { kunci: string; label: string; status: readonly StatusAntrean[] }[];
export type KunciStatus = (typeof SARING_STATUS)[number]["kunci"];

export interface SaringPapan {
  status: KunciStatus;
  poliId: string | null;
  loketId: string | null;
  sumber: SumberAntrean | null;
  kata: string;
}
export const SARING_AWAL: SaringPapan = { status: "semua", poliId: null, loketId: null, sumber: null, kata: "" };

export function cocokStatus(status: StatusAntrean, kunci: KunciStatus): boolean {
  const dipilih: readonly StatusAntrean[] = SARING_STATUS.find((s) => s.kunci === kunci)?.status ?? [];
  return dipilih.length === 0 || dipilih.includes(status);
}

export const tujuanAntrean = (a: AntreanDTO): string =>
  a.poli ? `${a.poli.nama}, ${namaDokter(a)}` : "Poli dan dokter dipilih di loket";

export function memuatKata(a: AntreanDTO, kata: string): boolean {
  const isi = [
    a.nomor,
    a.nomorPoli,
    a.nomorFarmasi,
    a.kodebooking,
    a.pasien?.nama,
    a.pasien?.noRm,
    a.poli?.nama,
    a.dokter?.nama,
    a.loket?.nama,
  ];
  return isi.some((teks) => teks?.toLowerCase().includes(kata));
}

export function saringSelainStatus(daftar: readonly AntreanDTO[], saring: SaringPapan): AntreanDTO[] {
  const kata = saring.kata.trim().toLowerCase();
  return daftar.filter(
    (a) =>
      (saring.poliId === null || a.poli?.id === saring.poliId) &&
      (saring.loketId === null || a.loket?.id === saring.loketId) &&
      (saring.sumber === null || a.sumber === saring.sumber) &&
      (kata === "" || memuatKata(a, kata)),
  );
}

export const adaSaringan = ({ kata, ...lain }: SaringPapan): boolean =>
  kata.trim() !== "" || lain.status !== "semua" || Boolean(lain.poliId ?? lain.loketId ?? lain.sumber);

export interface Pilihan {
  id: string;
  nama: string;
}

export function pilihanUnik(daftar: readonly AntreanDTO[], bidang: "poli" | "loket"): Pilihan[] {
  const unik = new Map<string, string>();
  for (const a of daftar) {
    const isi = a[bidang];
    if (isi) unik.set(isi.id, isi.nama);
  }
  return [...unik].map(([id, nama]) => ({ id, nama })).sort((a, b) => a.nama.localeCompare(b.nama, "id", { numeric: true }));
}

export const menitSejak = (waktu: string | number, sekarang: number): number =>
  Math.max(0, Math.floor((sekarang - new Date(waktu).getTime()) / MENIT));

export const lamaTunggu = (a: AntreanDTO, sekarang: number): number | null =>
  a.status === "MenungguAdmisi" ? menitSejak(a.statusAt, sekarang) : null;

export interface RingkasanPapan {
  total: number;
  anjungan: number;
  loket: number;
  online: number;
  booking: number;
  menunggu: number;
  terlama: number;
  dipanggil: number;
  dipanggilUlang: number;
  diteruskan: number;
  gugur: number;
}

export function ringkasPapan(daftar: readonly AntreanDTO[], sekarang: number): RingkasanPapan {
  const hitung = (cocok: (a: AntreanDTO) => boolean) => daftar.filter(cocok).length;
  const dipanggil = daftar.filter((a) => a.status === "DipanggilAdmisi");
  const gugur = hitung((a) => STATUS_GUGUR.includes(a.status));
  const anjungan = hitung((a) => a.sumber === "Onsite");
  const loket = hitung((a) => a.sumber === "Loket");
  return {
    total: daftar.length,
    anjungan,
    loket,
    online: daftar.length - anjungan - loket,
    booking: hitung((a) => a.status === "Booked"),
    menunggu: hitung((a) => a.status === "MenungguAdmisi"),
    terlama: daftar.reduce((m, a) => Math.max(m, lamaTunggu(a, sekarang) ?? 0), 0),
    dipanggil: dipanggil.length,
    dipanggilUlang: dipanggil.filter((a) => a.panggilanKe > 1).length,
    diteruskan: daftar.length - gugur - hitung((a) => SEBELUM_POLI.includes(a.status)),
    gugur,
  };
}

export interface AksiTersedia {
  hadir: boolean;
  panggil: boolean;
  ulang: boolean;
  respon: boolean;
}

export const aksiTersedia = ({ status }: Pick<AntreanDTO, "status">): AksiTersedia => ({
  hadir: status === "Booked",
  panggil: status === "MenungguAdmisi",
  ulang: status === "DipanggilAdmisi",
  respon: status === "DipanggilAdmisi" || status === "DilayaniAdmisi",
});

export interface IzinLoket {
  melayani: boolean;
  membatalkan: boolean;
  ubahKunjungan: boolean;
}

export interface Penghentian {
  batal: boolean;
  tidakHadir: boolean;
}

export function penghentian({ status, kunjunganId }: Pick<AntreanDTO, "status" | "kunjunganId">, izin: IzinLoket): Penghentian {
  const sebelumPoli = SEBELUM_POLI.includes(status);
  const tanpaKunjungan = kunjunganId === null;
  return {
    batal: sebelumPoli && tanpaKunjungan && izin.membatalkan,
    tidakHadir: sebelumPoli && izin.melayani && (tanpaKunjungan || izin.ubahKunjungan),
  };
}

export function sebutanHenti({ batal, tidakHadir }: Penghentian): string | null {
  if (batal) return tidakHadir ? "Batal atau tidak hadir" : "Batalkan antrean";
  return tidakHadir ? "Tidak hadir" : null;
}

export interface LebihAwal {
  antrean: AntreanDTO;
  jumlah: number;
}

export interface Giliran {
  berikutnya: AntreanDTO | null;
  membantu: string | null;
  menunggu: number;
  lebihAwal?: LebihAwal;
}

const urutGiliran = (a: AntreanDTO, b: AntreanDTO): number =>
  Number(b.prioritas) - Number(a.prioritas) || a.statusAt.localeCompare(b.statusAt) || a.id.localeCompare(b.id);

export const nomorDiLoket = (a: AntreanDTO, layanan: LayananLoket): string =>
  layanan === "Farmasi" ? nomorTampil(a) : a.nomor;

export const urutNomorFarmasi = (a: AntreanDTO, b: AntreanDTO): number =>
  (a.dilewatiAt ?? "").localeCompare(b.dilewatiAt ?? "") ||
  Number(b.prioritas) - Number(a.prioritas) ||
  (a.nomorFarmasi ?? "").localeCompare(b.nomorFarmasi ?? "", "id", { numeric: true });

function giliranFarmasi(daftar: readonly AntreanDTO[]): Giliran {
  const bernomor = daftar.filter((a) => a.nomorFarmasi !== null).sort(urutNomorFarmasi);
  const siap = bernomor.filter((a) => a.status === SIAP_DIPANGGIL.Farmasi);
  const [antrean, ...lain] = siap.length > 0 ? [] : bernomor.filter((a) => a.status === "MenungguFarmasi");
  return {
    berikutnya: siap[0] ?? null,
    membantu: null,
    menunggu: siap.length,
    ...(antrean ? { lebihAwal: { antrean, jumlah: lain.length + 1 } } : {}),
  };
}

export function giliranLoket(daftar: AntreanDTO[], sesi: SesiLoketDTO, loketSepos: readonly string[]): Giliran {
  if (sesi.layanan === "Farmasi") return giliranFarmasi(daftar);
  const siap = daftar.filter((a) => a.status === SIAP_DIPANGGIL.Admisi);
  const antre = sesuaiJenis(siap, sesi.jenisPasien).sort(urutGiliran);
  const milik = antre.filter((a) => a.loket?.id === sesi.loket.id);
  if (milik.length > 0) return { berikutnya: milik[0], membantu: null, menunggu: milik.length };
  const teman = antre.find((a) => a.loket !== null && loketSepos.includes(a.loket.id));
  return { berikutnya: teman ?? null, membantu: teman?.loket?.nama ?? null, menunggu: 0 };
}

export const diLoketIni = (a: AntreanDTO, sesi: SesiLoketDTO | null): boolean =>
  sesi !== null && SEDANG_DILAYANI[sesi.layanan].includes(a.status) && a.loketPemanggil?.id === sesi.loket.id;

export function sedangDiLoket(daftar: readonly AntreanDTO[], sesi: SesiLoketDTO): AntreanDTO | null {
  return daftar
    .filter((a) => diLoketIni(a, sesi))
    .reduce<AntreanDTO | null>((t, a) => (t === null || a.statusAt > t.statusAt ? a : t), null);
}

const urlPasien = (noRm: string): string => `/ehis-registration/pasien/${encodeURIComponent(noRm)}`;

export const urlPendaftaran = (noRm: string, antreanId: string): string =>
  `${urlPasien(noRm)}?antrean=${encodeURIComponent(antreanId)}`;

export function urlKunjungan({ pasien, kunjunganId }: Pick<AntreanDTO, "pasien" | "kunjunganId">, tab?: string): string | null {
  if (!pasien || !kunjunganId) return null;
  const alamat = `${urlPasien(pasien.noRm)}/kunjungan/${encodeURIComponent(kunjunganId)}`;
  return tab ? `${alamat}?tab=${encodeURIComponent(tab)}` : alamat;
}

export function arahSesudahHadir(a: AntreanDTO): string {
  if (a.status === "MenungguPoli") return `Arahkan ke ${namaPoli(a)}, nomor ${nomorTampil(a)}`;
  return `Menunggu dipanggil di ${a.loket?.nama ?? "loket admisi"}`;
}
