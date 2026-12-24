// Konstanta + fungsi murni halaman Pasien (registrasi): label penjamin/unit/status kunjungan,
// pengenal jenis kata cari (nama · NIK · No. RM), format umur/tanggal/waktu relatif, alamat ringkas.
// Waktu kunjungan = instan → ditampilkan di zona lokal browser; tanggal lahir = tanggal kalender
// (YYYY-MM-DD) dibaca apa adanya, tanpa konversi zona.

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import type { PatientDTO } from "@/lib/api/patients";
import type { PatientAddressDTO, PatientPenjaminDTO } from "@/lib/schemas/patient";
import { localYmd } from "@/lib/time/localTime";

export type SaringUbin = "semua" | "dilayani" | "lengkapi" | "hariIni";
export type SaringPenjamin = "semua" | "BPJS" | "Umum" | "Asuransi" | "Jamkesda";
export type Urut = "terbaru" | "nama";

export const PER_HALAMAN = 25;

export const UBIN: readonly { k: SaringUbin; label: string; ket: string; tone: BadgeTone }[] = [
  { k: "semua", label: "Semua pasien", ket: "Terdaftar di rumah sakit", tone: "slate" },
  { k: "dilayani", label: "Sedang dilayani", ket: "Punya kunjungan aktif", tone: "emerald" },
  { k: "lengkapi", label: "Perlu dilengkapi", ket: "Data draf / tak dikenal", tone: "amber" },
  { k: "hariIni", label: "Terdaftar hari ini", ket: "Pasien baru hari ini", tone: "sky" },
];

export const URUTAN_PENJAMIN: readonly Exclude<SaringPenjamin, "semua">[] = ["BPJS", "Umum", "Asuransi", "Jamkesda"];

/** Tipe penjamin (enum server) → label + nada badge. */
export const PENJAMIN: Record<string, { label: string; tone: BadgeTone }> = {
  BPJS_Non_PBI: { label: "BPJS Non-PBI", tone: "teal" },
  BPJS_PBI: { label: "BPJS PBI", tone: "teal" },
  Umum: { label: "Umum", tone: "slate" },
  Asuransi: { label: "Asuransi", tone: "indigo" },
  Jamkesda: { label: "Jamkesda", tone: "cyan" },
};

export const UNIT: Record<string, string> = { IGD: "IGD", RawatJalan: "Rawat jalan", RawatInap: "Rawat inap" };

/** Status kunjungan (lifecycle encounter) → label + nada. Aktif = Registered/Queued/InService. */
interface StatusKunjungan {
  label: string;
  tone: BadgeTone;
  aktif: boolean;
}

const BOOKING: StatusKunjungan = { label: "Booking", tone: "sky", aktif: false };

const STATUS_KUNJUNGAN: Record<string, StatusKunjungan> = {
  Registered: { label: "Menunggu diterima", tone: "amber", aktif: true },
  Queued: { label: "Dalam antrean", tone: "amber", aktif: true },
  InService: { label: "Sedang dilayani", tone: "emerald", aktif: true },
  Completed: { label: "Selesai", tone: "slate", aktif: false },
  Closed: { label: "Selesai", tone: "slate", aktif: false },
  Billed: { label: "Selesai · ditagih", tone: "slate", aktif: false },
  Claimed: { label: "Selesai · diklaim", tone: "slate", aktif: false },
  Cancelled: { label: "Dibatalkan", tone: "rose", aktif: false },
};

export function statusKunjungan(status: string, booking: boolean): StatusKunjungan {
  if (booking && status === "Registered") return BOOKING;
  return STATUS_KUNJUNGAN[status] ?? { label: status, tone: "slate", aktif: false };
}

export const GOL_DARAH: Record<string, string> = { A: "A", B: "B", AB: "AB", O: "O", TidakDiketahui: "Tidak diketahui" };
export const STATUS_KAWIN: Record<string, string> = {
  BelumKawin: "Belum kawin",
  Kawin: "Kawin",
  CeraiHidup: "Cerai hidup",
  CeraiMati: "Cerai mati",
};

export const hrefPasien = (id: string) => `/ehis-registration/pasien/${id}`;
export const hrefKunjungan = (pid: string, kid: string) => `/ehis-registration/pasien/${pid}/kunjungan/${kid}`;

export const angka = (n: number) => n.toLocaleString("id-ID");

/**
 * Jenis kata cari — menentukan jalur server: NIK (16 digit) & No. RM (8+ digit / RM-YYYY-N) = cari
 * persis; angka lain belum lengkap (tidak dikirim); selainnya = nama (mengandung).
 */
export type JenisCari = "kosong" | "nik" | "rm" | "angka" | "nama";
export function jenisCari(q: string): JenisCari {
  const s = q.trim();
  if (!s) return "kosong";
  if (/^\d{16}$/.test(s)) return "nik";
  if (/^(?:RM-\d{4}-\d+|\d{8,})$/i.test(s)) return /^\d+$/.test(s) && s.length > 16 ? "angka" : "rm";
  if (/^\d+$/.test(s)) return "angka";
  return "nama";
}

export function namaTampil(p: Pick<PatientDTO, "nama" | "gelarDepan" | "gelarBelakang">): string {
  const inti = [p.gelarDepan?.trim(), p.nama].filter(Boolean).join(" ");
  return p.gelarBelakang?.trim() ? `${inti}, ${p.gelarBelakang.trim()}` : inti;
}

/** Dua huruf awal nama inti (tanpa sapaan TN./NY.). */
export function inisial(nama: string): string {
  const kata = nama.replace(/^(TN|NY|AN|BY)\.\s*/i, "").split(/[\s-]+/).filter(Boolean);
  return (kata.slice(0, 2).map((k) => k[0]).join("") || "?").toUpperCase();
}

export function penjaminPrimer(p: Pick<PatientDTO, "penjamin">): PatientPenjaminDTO | null {
  return p.penjamin.find((x) => x.isPrimer) ?? p.penjamin[0] ?? null;
}

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "1990-03-12" → "12 Mar 1990" (tanggal kalender, tanpa zona). */
export function fmtTanggalKalender(ymd: string | null): string {
  if (!ymd) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd);
  return m ? `${Number(m[3])} ${BULAN[Number(m[2]) - 1]} ${m[1]}` : ymd;
}

/** Umur ringkas dari tanggal lahir: "34 th" · bayi "8 bln" / "12 hr". */
export function labelUmur(p: Pick<PatientDTO, "umur" | "tanggalLahir">, now = new Date()): string {
  if (p.umur !== null && p.umur >= 1) return `${p.umur} th`;
  const m = p.tanggalLahir ? /^(\d{4})-(\d{2})-(\d{2})/.exec(p.tanggalLahir) : null;
  if (!m) return p.umur === null ? "—" : `${p.umur} th`;
  const lahir = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const bulan = (now.getFullYear() - lahir.getFullYear()) * 12 + now.getMonth() - lahir.getMonth() - (now.getDate() < lahir.getDate() ? 1 : 0);
  if (bulan >= 1) return `${bulan} bln`;
  return `${Math.max(0, Math.floor((now.getTime() - lahir.getTime()) / 86_400_000))} hr`;
}

const jam = (d: Date) => d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

/** Instan → "hari ini 08.30" · "kemarin 14.10" · "3 hari lalu" · "12 Mar 2026" (zona lokal). */
export function waktuRelatif(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const hariIni = localYmd(now);
  const kemarin = localYmd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const tgl = localYmd(d);
  if (tgl === hariIni) return `hari ini ${jam(d)}`;
  if (tgl === kemarin) return `kemarin ${jam(d)}`;
  const selisih = Math.round((new Date(`${hariIni}T00:00`).getTime() - new Date(`${tgl}T00:00`).getTime()) / 86_400_000);
  if (selisih > 1 && selisih < 7) return `${selisih} hari lalu`;
  return fmtTanggalKalender(tgl);
}

export const terdaftarHariIni = (iso: string, now = new Date()) => localYmd(iso) === localYmd(now);

export function alamatRingkas(a: PatientAddressDTO | undefined): string {
  if (!a) return "";
  const wilayah = [a.kelurahanNama, a.kecamatanNama, a.kotaNama, a.provinsiNama].filter(Boolean).join(", ");
  const jalan = [a.alamat, a.rtRw ? `RT/RW ${a.rtRw}` : null].filter(Boolean).join(" ");
  return [jalan, wilayah, a.kodePos].filter(Boolean).join(" · ");
}

/** Data perlu dilengkapi di loket: draf (kiosk/MJKN) atau pasien tak dikenal. */
export const perluDilengkapi = (p: Pick<PatientDTO, "dataLengkap" | "isAnonim">) => !p.dataLengkap || p.isAnonim;
