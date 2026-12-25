// Bersama tab Rujukan Keluar: isian form, aturan (cermin server — server tetap penentu), payload
// V-Claim `Rujukan/2.0/insert` untuk pratinjau, label & format tanggal.
// Tanggal di sini = tanggal kalender "YYYY-MM-DD" (bukan instan) → aritmetika kalender murni.

import type { RujukanKonteksDTO } from "@/lib/api/rujukanEksternal/rujukanEksternal";
import type { InsertRujukanPayload } from "@/lib/bpjs/bpjsContracts";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";

export const MASA_BERLAKU_HARI = 90;

export interface KodeNama { kode: string; nama: string }

export interface IsianRujukan {
  tipeRujukan: "0" | "1" | "2";
  jnsPelayanan: "1" | "2";
  tujuan: KodeNama | null;
  poli: KodeNama | null;
  tglRujukan: string;
  tglRencana: string;
  diagKode: string;
  catatan: string;
}

export const DRAF_RUJUKAN_KELUAR = jenisDraf<IsianBerdasar<IsianRujukan>>("rujukan-keluar", "Rujukan keluar");

export type FieldRujukan = "tujuan" | "poli" | "jnsPelayanan" | "tglRujukan" | "tglRencana" | "diagKode";
/** Urutan fokus saat validasi gagal = urutan tampil di form. */
export const URUTAN_FIELD: FieldRujukan[] = ["jnsPelayanan", "tujuan", "poli", "tglRujukan", "tglRencana", "diagKode"];

export const TIPE_RUJUKAN = [
  { v: "0", label: "Penuh", ket: "Alih rawat seluruhnya ke faskes tujuan" },
  { v: "1", label: "Partial", ket: "Hanya pemeriksaan/tindakan tertentu, pasien kembali" },
  { v: "2", label: "Rujuk balik PRB", ket: "Pasien kronis stabil kembali ke FKTP" },
] as const;

export const JNS_PELAYANAN = [
  { v: "2", label: "Rawat jalan", ket: "Poliklinik" },
  { v: "1", label: "Rawat inap", ket: "Bangsal / perawatan" },
] as const;

export const CATATAN_MAKS = 1000;

export function isianAwal(k: Pick<RujukanKonteksDTO, "hariIni" | "diagnosa">): IsianRujukan {
  const utama = k.diagnosa.find((d) => d.tipe === "Utama") ?? k.diagnosa[0];
  return {
    tipeRujukan: "0",
    jnsPelayanan: "2",
    tujuan: null,
    poli: null,
    tglRujukan: k.hariIni,
    tglRencana: "",
    diagKode: utama?.kode ?? "",
    catatan: "",
  };
}

export function tambahHari(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return "";
  const t = new Date(Date.UTC(y, m - 1, d) + n * 86_400_000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

/** Selisih hari kalender b − a. */
export function selisihHari(a: string, b: string): number {
  const ke = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ke(b) - ke(a)) / 86_400_000);
}

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** "2026-12-12" → "12 Des 2026". */
export function fmtTgl(ymd?: string): string {
  if (!ymd) return "—";
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return `${d} ${BULAN[m - 1]} ${y}`;
}

/** Galat per field — cermin `periksaIsian` server + kewajiban isi. Kosong = siap terbit. */
export function periksa(i: IsianRujukan, k: Pick<RujukanKonteksDTO, "jenis" | "hariIni" | "sep" | "diagnosa">): Partial<Record<FieldRujukan, string>> {
  const g: Partial<Record<FieldRujukan, string>> = {};
  const prb = i.tipeRujukan === "2";
  const jkn = k.jenis === "jkn";

  if (!i.tujuan) g.tujuan = "Pilih faskes tujuan.";
  else if (jkn && !/^[0-9A-Z]{8}$/i.test(i.tujuan.kode)) g.tujuan = "Pilih faskes dari referensi BPJS (kode PPK 8 karakter).";
  if (!prb && jkn && !i.poli?.kode) g.poli = "Pilih poli tujuan.";
  if (prb && i.jnsPelayanan !== "2") g.jnsPelayanan = "Rujuk balik PRB hanya untuk rawat jalan.";

  if (!i.tglRujukan) g.tglRujukan = "Isi tanggal rujukan.";
  else if (i.tglRujukan > k.hariIni) g.tglRujukan = "Tanggal rujukan tidak boleh melewati hari ini.";
  else if (k.sep?.tglSep && i.tglRujukan < k.sep.tglSep) g.tglRujukan = `Tidak boleh sebelum tanggal SEP (${fmtTgl(k.sep.tglSep)}).`;

  if (!i.tglRencana) g.tglRencana = "Isi rencana kunjungan.";
  else if (i.tglRujukan && i.tglRencana < i.tglRujukan) g.tglRencana = "Tidak boleh sebelum tanggal rujukan.";
  else if (i.tglRujukan && i.tglRencana > tambahHari(i.tglRujukan, MASA_BERLAKU_HARI)) {
    g.tglRencana = `Melewati masa berlaku rujukan (${MASA_BERLAKU_HARI} hari).`;
  }

  if (k.diagnosa.length === 0) g.diagKode = "Kunjungan belum punya diagnosa — isi dulu di tab Diagnosa.";
  else if (!k.diagnosa.some((d) => d.kode === i.diagKode)) g.diagKode = "Pilih satu diagnosa rujukan.";
  return g;
}

/** Payload resmi V-Claim (pratinjau). `noSep` & `user` = nilai yang akan dipakai server. */
export function payloadVclaim(i: IsianRujukan, k: Pick<RujukanKonteksDTO, "sep" | "user">): { request: { t_rujukan: InsertRujukanPayload } } {
  const prb = i.tipeRujukan === "2";
  return {
    request: {
      t_rujukan: {
        noSep: k.sep?.noSep ?? "",
        tglRujukan: i.tglRujukan,
        tglRencanaKunjungan: i.tglRencana,
        ppkDirujuk: i.tujuan?.kode ?? "",
        jnsPelayanan: i.jnsPelayanan,
        catatan: i.catatan.trim(),
        diagRujukan: i.diagKode,
        tipeRujukan: i.tipeRujukan,
        poliRujukan: prb ? "" : i.poli?.kode ?? "",
        user: k.user,
      },
    },
  };
}

/** Status masa berlaku surat terbit terhadap hari ini. */
export function statusBerlaku(berlaku: string | undefined, hariIni: string): { label: string; nada: "ok" | "segera" | "lewat" } {
  if (!berlaku) return { label: "Tanpa batas", nada: "ok" };
  const sisa = selisihHari(hariIni, berlaku);
  if (sisa < 0) return { label: "Kedaluwarsa", nada: "lewat" };
  if (sisa <= 7) return { label: `Sisa ${sisa} hari`, nada: "segera" };
  return { label: `Berlaku s.d. ${fmtTgl(berlaku)}`, nada: "ok" };
}
