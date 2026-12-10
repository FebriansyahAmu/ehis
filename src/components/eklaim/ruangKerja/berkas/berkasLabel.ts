// Label, ikon, dan pesan berkas klaim (C-A26) — bahasa pengguna, tanpa istilah teknis.

import {
  Activity,
  ClipboardList,
  FileHeart,
  FileStack,
  FileText,
  FlaskConical,
  IdCard,
  Pill,
  Receipt,
  ScanLine,
  Scissors,
  Send,
  ShieldCheck,
  Siren,
  type LucideIcon,
} from "lucide-react";
import { ApiError } from "@/lib/api/client";
import { BATAS_UKURAN_BERKAS, MIME_UNGGAH, type JenisBerkas, type SumberBerkas } from "@/lib/schemas/eklaim/berkas";

export const JENIS_INFO: Record<JenisBerkas, { label: string; Ikon: LucideIcon; ket: string }> = {
  sep: { label: "SEP", Ikon: ShieldCheck, ket: "Surat Elegibilitas Peserta BPJS — dasar penjaminan episode ini" },
  resume_medis: { label: "Resume medis", Ikon: FileHeart, ket: "Ringkasan perawatan, diagnosis, dan terapi dari DPJP" },
  laboratorium: { label: "Hasil laboratorium", Ikon: FlaskConical, ket: "Hasil pemeriksaan yang sudah divalidasi dokter laboratorium" },
  radiologi: { label: "Hasil radiologi", Ikon: ScanLine, ket: "Ekspertise radiolog yang sudah dirilis" },
  cppt: { label: "CPPT", Ikon: ClipboardList, ket: "Catatan perkembangan pasien terintegrasi seluruh PPA" },
  triase: { label: "Triase IGD", Ikon: Siren, ket: "Lembar triase saat pasien masuk IGD" },
  tagihan: { label: "Rincian tagihan & kuitansi", Ikon: Receipt, ket: "Rincian biaya dan kuitansi pembayaran episode" },
  klaim_eklaim: { label: "PDF klaim E-Klaim", Ikon: Send, ket: "Lembar klaim dari aplikasi E-Klaim — tersedia sesudah final klaim" },
  laporan_operasi: { label: "Laporan operasi", Ikon: Scissors, ket: "Laporan operasi / tindakan di kamar operasi" },
  resep_obat: { label: "Resep / obat", Ikon: Pill, ket: "Resep, daftar obat, atau bukti pemakaian obat" },
  surat_rujukan: { label: "Surat rujukan", Ikon: FileText, ket: "Surat rujukan masuk / keluar" },
  kartu_identitas: { label: "Identitas & kepesertaan", Ikon: IdCard, ket: "KTP, kartu JKN, atau kartu keluarga" },
  penunjang_lain: { label: "Penunjang lain", Ikon: Activity, ket: "EKG, USG, hasil pemeriksaan penunjang lainnya" },
  lain_lain: { label: "Lain-lain", Ikon: FileStack, ket: "Berkas pendukung lain" },
};

export const SUMBER_INFO: Record<SumberBerkas, { label: string; nada: string }> = {
  rme: { label: "Dari RME", nada: "bg-teal-50 text-teal-800" },
  eklaim: { label: "Dari E-Klaim", nada: "bg-sky-50 text-sky-800" },
  unggahan: { label: "Unggahan", nada: "bg-slate-100 text-slate-700" },
};

export function ukuran(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
}

const EKSTENSI = /\.(pdf|jpe?g|png)$/i;

/** Pemeriksaan awal di browser (server tetap memeriksa isi berkas). Null = boleh diunggah. */
export function cekBerkasKlien(f: File): string | null {
  if (f.size === 0) return "Berkas kosong — pilih berkas lain.";
  if (f.size > BATAS_UKURAN_BERKAS) return `Ukuran ${ukuran(f.size)} melebihi batas ${ukuran(BATAS_UKURAN_BERKAS)}. Kecilkan atau pisah berkasnya.`;
  const tipeOk = (MIME_UNGGAH as readonly string[]).includes(f.type) || EKSTENSI.test(f.name);
  if (!tipeOk) return "Format tidak didukung. Unggah PDF, JPG, atau PNG.";
  return null;
}

/** Pesan galat untuk pengguna: pesan server sudah berbahasa pengguna; status teknis diterjemahkan. */
export function pesanBerkas(e: unknown, aksi: string): string {
  if (e instanceof ApiError) {
    if (e.status === 0 || e.code === "NETWORK") return `${aksi} gagal karena koneksi ke server terputus. Periksa jaringan lalu coba lagi.`;
    if (e.status === 401) return "Sesi Anda berakhir. Masuk lagi, lalu ulangi.";
    if (e.status === 403) return `Akun Anda tidak berwenang untuk ${aksi.toLowerCase()}.`;
    if (e.status === 413) return "Berkas terlalu besar. Batasnya 10 MB.";
    if (e.status >= 500 && e.code !== "UPSTREAM") return `${aksi} gagal karena gangguan di server. Coba lagi beberapa saat lagi.`;
    if (e.code === "NOT_IMPLEMENTED") return e.message;
    return e.message || `${aksi} gagal. Coba lagi.`;
  }
  return `${aksi} gagal karena koneksi ke server terputus. Periksa jaringan lalu coba lagi.`;
}
