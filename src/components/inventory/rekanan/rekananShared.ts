/**
 * Rekanan (vendor / PBF / distributor) — label jenis & status, saringan, pencarian, urutan, dan
 * isian form (validasi mencerminkan aturan server di schemas/inventory/vendor.ts). Fungsi murni.
 */

import type { BadgeTone } from "@/components/bpjs/shared/badge";
import type { CreateVendorInput, UpdateVendorInput, VendorDTO } from "@/lib/api/inventory/vendor";

// ── Jenis & status ───────────────────────────────────────

export type JenisRekanan = VendorDTO["jenis"];
export const URUTAN_JENIS: readonly JenisRekanan[] = ["PBF", "Distributor", "Manufaktur"];
export const JENIS: Record<JenisRekanan, { label: string; ket: string }> = {
  PBF: { label: "PBF", ket: "Pedagang Besar Farmasi — pemasok obat & BMHP berizin" },
  Distributor: { label: "Distributor", ket: "Penyalur alat kesehatan dan BMHP" },
  Manufaktur: { label: "Manufaktur", ket: "Produsen yang memasok langsung" },
};

export const STATUS_REKANAN: Record<VendorDTO["status"], { label: string; tone: BadgeTone }> = {
  Aktif: { label: "Aktif", tone: "emerald" },
  Non_Aktif: { label: "Nonaktif", tone: "slate" },
};

export const HREF_REKANAN = "/ehis-inventory/rekanan";
export const hrefTerimaDari = (vendorId: string) => `/ehis-inventory/pengiriman/penerimaan/baru?rekanan=${encodeURIComponent(vendorId)}`;

/** PBF tanpa no. izin — data legalitas pemasok belum lengkap. */
export const tanpaIzin = (v: Pick<VendorDTO, "jenis" | "izinPbf">) => v.jenis === "PBF" && !v.izinPbf;

// ── Saringan, pencarian, urutan ──────────────────────────

export type SaringRekanan = "semua" | "Aktif" | "Non_Aktif" | "tanpaIzin";

export function cocokSaring(v: VendorDTO, s: SaringRekanan): boolean {
  if (s === "semua") return true;
  if (s === "tanpaIzin") return tanpaIzin(v);
  return v.status === s;
}

const berisi = (teks: string | null | undefined, t: string) => !!teks && teks.toLowerCase().includes(t);

export function cocokRekanan(v: VendorDTO, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return (
    berisi(v.nama, t) ||
    berisi(v.kode, t) ||
    berisi(v.kontakNama, t) ||
    berisi(v.telp, t) ||
    berisi(v.email, t) ||
    berisi(v.izinPbf, t) ||
    berisi(v.alamat, t)
  );
}

export type KolomUrut = "nama" | "waktuKirim" | "terakhir";
export interface Urutan {
  kolom: KolomUrut;
  arah: "ascending" | "descending";
}
export const LABEL_KOLOM: Record<KolomUrut, string> = { nama: "Rekanan", waktuKirim: "Waktu kirim", terakhir: "Penerimaan terakhir" };

/** Salinan terurut. Nilai kosong (waktu kirim 0, belum pernah menerima) selalu di bawah. */
export function urutkan(rows: readonly VendorDTO[], u: Urutan): VendorDTO[] {
  const k = u.arah === "ascending" ? 1 : -1;
  const nilai = (v: VendorDTO): string | number | null =>
    u.kolom === "nama" ? v.nama.toLowerCase() : u.kolom === "waktuKirim" ? v.leadTimeHari || null : (v.penerimaan?.terakhir ?? null);
  return [...rows].sort((a, b) => {
    const x = nilai(a);
    const y = nilai(b);
    if (x === null || y === null) return x === y ? a.nama.localeCompare(b.nama, "id") : x === null ? 1 : -1;
    const c = typeof x === "string" && typeof y === "string" ? x.localeCompare(y, "id") : (x as number) - (y as number);
    return c !== 0 ? c * k : a.nama.localeCompare(b.nama, "id");
  });
}

// ── Tampilan ─────────────────────────────────────────────

export const labelWaktuKirim = (hari: number) => (hari > 0 ? `± ${hari} hari` : "Belum diatur");

/** Tautan `tel:` — hanya angka dan "+". */
export const hrefTel = (telp: string) => `tel:${telp.replace(/[^\d+]/g, "")}`;

// ── Isian form ───────────────────────────────────────────

export interface IsianRekanan {
  nama: string;
  jenis: JenisRekanan | "";
  izinPbf: string;
  kontakNama: string;
  telp: string;
  email: string;
  alamat: string;
  waktuKirim: string;
}
export type MedanRekanan = keyof IsianRekanan;
export type GalatIsian = Partial<Record<MedanRekanan, string>>;

export const ISIAN_KOSONG: IsianRekanan = { nama: "", jenis: "", izinPbf: "", kontakNama: "", telp: "", email: "", alamat: "", waktuKirim: "" };

export function keIsian(v: VendorDTO): IsianRekanan {
  return {
    nama: v.nama,
    jenis: v.jenis,
    izinPbf: v.izinPbf ?? "",
    kontakNama: v.kontakNama,
    telp: v.telp,
    email: v.email ?? "",
    alamat: v.alamat,
    waktuKirim: v.leadTimeHari > 0 ? String(v.leadTimeHari) : "",
  };
}

export const MAKS_ALAMAT = 300;
const TELP = /^[0-9+()\-.\s]+$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Urutan medan = urutan tampil (galat pertama yang difokuskan). */
export const URUTAN_MEDAN: readonly MedanRekanan[] = ["nama", "jenis", "izinPbf", "kontakNama", "telp", "email", "alamat", "waktuKirim"];

export function periksaIsian(i: IsianRekanan): GalatIsian {
  const g: GalatIsian = {};
  const nama = i.nama.trim();
  if (!nama) g.nama = "Nama rekanan wajib diisi.";
  else if (nama.length > 200) g.nama = "Nama rekanan maksimal 200 karakter.";
  if (!i.jenis) g.jenis = "Pilih jenis rekanan.";
  if (i.izinPbf.trim().length > 80) g.izinPbf = "No. izin maksimal 80 karakter.";
  if (!i.kontakNama.trim()) g.kontakNama = "Nama kontak wajib diisi.";
  const telp = i.telp.trim();
  if (!telp) g.telp = "Nomor telepon wajib diisi.";
  else if (!TELP.test(telp)) g.telp = "Nomor telepon hanya boleh berisi angka, spasi, +, -, dan ( ).";
  else if (telp.length < 6) g.telp = "Nomor telepon terlalu pendek.";
  const email = i.email.trim();
  if (email && !EMAIL.test(email)) g.email = "Format email tidak valid — contoh: nama@perusahaan.co.id.";
  if (i.alamat.trim().length > MAKS_ALAMAT) g.alamat = `Alamat maksimal ${MAKS_ALAMAT} karakter.`;
  if (Number(i.waktuKirim || 0) > 365) g.waktuKirim = "Waktu kirim maksimal 365 hari.";
  return g;
}

export function keInputBaru(i: IsianRekanan): CreateVendorInput {
  return {
    nama: i.nama.trim(),
    jenis: i.jenis as JenisRekanan,
    izinPbf: i.izinPbf.trim() || null,
    kontakNama: i.kontakNama.trim(),
    telp: i.telp.trim(),
    email: i.email.trim() || null,
    alamat: i.alamat.trim(),
    leadTimeHari: Number(i.waktuKirim || 0),
  };
}

/** Hanya medan yang berubah dari data awal (PATCH parsial). Kosong = tidak ada perubahan. */
export function patchDari(awal: VendorDTO, i: IsianRekanan): UpdateVendorInput {
  const baru = keInputBaru(i);
  const p: UpdateVendorInput = {};
  if (baru.nama !== awal.nama) p.nama = baru.nama;
  if (baru.jenis !== awal.jenis) p.jenis = baru.jenis;
  if ((baru.izinPbf ?? null) !== (awal.izinPbf ?? null)) p.izinPbf = baru.izinPbf;
  if (baru.kontakNama !== awal.kontakNama) p.kontakNama = baru.kontakNama;
  if (baru.telp !== awal.telp) p.telp = baru.telp;
  if ((baru.email ?? null) !== (awal.email ?? null)) p.email = baru.email;
  if ((baru.alamat ?? "") !== awal.alamat) p.alamat = baru.alamat;
  if ((baru.leadTimeHari ?? 0) !== awal.leadTimeHari) p.leadTimeHari = baru.leadTimeHari;
  return p;
}

export const samaIsian = (a: IsianRekanan, b: IsianRekanan) => URUTAN_MEDAN.every((k) => a[k].trim() === b[k].trim());
