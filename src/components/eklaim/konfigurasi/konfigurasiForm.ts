// Logika murni halaman Konfigurasi E-Klaim: draf isian ↔ DTO, validasi per isian (pesan bahasa awam yang
// menyebut cara memperbaiki), dan payload PATCH berisi field yang berubah saja (absen = tidak diubah, C-A22).

import { infoKodeTarif, saranKodeTarif } from "@/lib/eklaim/kodeTarif";
import type { KonfigurasiEklaimDTO, SimpanKonfigurasiInput } from "@/lib/schemas/eklaim/klaimInput";

export type IsianKonfigurasi = "url" | "kunci" | "kodeTarif" | "bulan" | "hcu";

export interface DrafKonfigurasi {
  url: string;
  /** Kosong = kunci tidak diganti (tulis-saja, kunci tersimpan tidak pernah dikirim ke browser). */
  kunci: string;
  kodeTarif: string | null;
  /** Teks ketik "BB/TTTT". */
  bulan: string;
  /** Kebijakan klaim: hari HCU ikut dihitung hari ICU. */
  hcu: boolean;
}

/** Label kebijakan HCU (panel Perubahan & dialog konfirmasi). */
export const labelHcu = (v: boolean) => (v ? "dihitung hari ICU" : "terpisah dari ICU");

const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** "2027-06" → "06/2027". */
export function bulanKeTeks(ym: string): string {
  const [y, m] = ym.split("-");
  return y && m ? `${m}/${y}` : "";
}

/** "06/2027" · "6/2027" · "2027-06" → "2027-06"; null bila bukan bulan yang sah. */
export function teksKeBulan(teks: string): string | null {
  const t = teks.trim();
  const a = /^(0?[1-9]|1[0-2])\s*[/.-]\s*(\d{4})$/.exec(t);
  if (a) return `${a[2]}-${a[1].padStart(2, "0")}`;
  const b = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(t);
  return b ? `${b[1]}-${b[2]}` : null;
}

/** "2027-06" → "Juni 2027". */
export function labelBulan(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return y && m >= 1 && m <= 12 ? `${NAMA_BULAN[m - 1]} ${y}` : ym;
}

/** Indeks bulan (tahun × 12 + bulan 0–11) — dasar hitung selisih bulan tanpa urusan zona/hari. */
export function indeksBulan(d: Date): number {
  return d.getFullYear() * 12 + d.getMonth();
}

/** Jarak bulan "2027-06" dari bulan berjalan (indeksBulan) → teks awam. */
export function jarakBulan(ym: string, kini: number): { selisih: number; teks: string } {
  const [y, m] = ym.split("-").map(Number);
  const selisih = y * 12 + (m - 1) - kini;
  const teks =
    selisih > 0 ? `${selisih} bulan lagi` : selisih === 0 ? "berlaku mulai bulan ini" : `berlaku sejak ${-selisih} bulan lalu`;
  return { selisih, teks };
}

/** Uraian alamat untuk pratinjau (protokol · host · jalur); null bila bukan http(s) yang sah. */
export function uraiUrl(v: string): { protokol: "HTTP" | "HTTPS"; host: string; jalur: string; wsPhp: boolean } | null {
  try {
    const u = new URL(v.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return { protokol: u.protocol === "https:" ? "HTTPS" : "HTTP", host: u.host, jalur: u.pathname, wsPhp: /\/ws\.php$/i.test(u.pathname) };
  } catch {
    return null;
  }
}

export type Kecocokan =
  | { status: "cocok"; profil: string }
  | { status: "tidak_cocok"; profil: string; beda: string[] }
  | { status: "tak_bisa"; alasan: string };

/**
 * Kode tarif dibanding Profil RS — hanya untuk kode umum dan hanya dimensi yang bisa diturunkan dari profil
 * (kelas; kepemilikan kecuali BUMN). Kode yang keliru tidak ditolak E-Klaim, jadi ini satu-satunya pengaman.
 */
export function cekKecocokan(kode: string | null, profil: { kelas: string; kepemilikan: string } | null): Kecocokan {
  if (!profil) return { status: "tak_bisa", alasan: "Profil RS belum termuat" };
  const pilihan = infoKodeTarif(kode);
  if (!pilihan) return { status: "tak_bisa", alasan: "Kode tarif belum diatur" };
  if (!pilihan.kelas) return { status: "tak_bisa", alasan: "Kode RS rujukan nasional — cocokkan dengan SK" };
  const saran = saranKodeTarif(profil);
  const ringkas = `Kelas ${profil.kelas} · ${profil.kepemilikan}`;
  const beda = [
    saran.kelas && pilihan.kelas !== saran.kelas ? `kelas ${saran.kelas}` : null,
    saran.milik && pilihan.milik !== saran.milik ? profil.kepemilikan.toLowerCase() : null,
  ].filter((x): x is string => x !== null);
  if (beda.length > 0) return { status: "tidak_cocok", profil: ringkas, beda };
  if (!saran.kelas && !saran.milik) return { status: "tak_bisa", alasan: "Profil RS tidak bisa dipetakan — tentukan dari SK" };
  return { status: "cocok", profil: ringkas };
}

export function drafDari(d: KonfigurasiEklaimDTO): DrafKonfigurasi {
  return { url: d.baseUrl ?? "", kunci: "", kodeTarif: d.kodeTarif, bulan: bulanKeTeks(d.bulanWajibRme), hcu: d.hcuDihitungIcu };
}

const RS_LOKAL = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i;

export function cekUrl(v: string, mode: KonfigurasiEklaimDTO["mode"]): string | null {
  const t = v.trim();
  if (!t) return mode === "mock" ? null : "Isi alamat ws.php server E-Klaim, mis. http://192.168.1.10/E-Klaim/ws.php.";
  let u: URL;
  try {
    u = new URL(t);
  } catch {
    return "Alamat belum lengkap — tulis dengan http://, mis. http://192.168.1.10/E-Klaim/ws.php.";
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "Alamat harus diawali http:// atau https://.";
  if (mode === "prod" && u.protocol === "http:" && !RS_LOKAL.test(u.hostname)) {
    return "Mode produksi: pakai https:// atau alamat jaringan lokal RS (mis. 192.168.x.x).";
  }
  return null;
}

/** Bukan galat: alamat sah tetapi tidak tampak seperti ws.php (sering tertukar dengan halaman login E-Klaim). */
export function saranUrl(v: string): string | null {
  try {
    return /\/ws\.php$/i.test(new URL(v.trim()).pathname)
      ? null
      : "Alamat web service biasanya berakhir /E-Klaim/ws.php — pastikan bukan alamat halaman login E-Klaim.";
  } catch {
    return null;
  }
}

export function cekKunci(v: string): string | null {
  if (!v) return null;
  if (v.length !== 64) return `Kunci harus tepat 64 karakter — yang tertulis ${v.length}. Salin ulang dari aplikasi E-Klaim.`;
  if (!/^[0-9a-fA-F]+$/.test(v)) return "Kunci hanya berisi angka 0–9 dan huruf a–f. Salin ulang dari aplikasi E-Klaim.";
  return null;
}

export function cekBulan(v: string): string | null {
  if (!v.trim()) return "Isi bulan layanan dengan format BB/TTTT, mis. 06/2027.";
  return teksKeBulan(v) ? null : "Tulis bulan dengan format BB/TTTT, mis. 06/2027.";
}

export function cekSemua(f: DrafKonfigurasi, mode: KonfigurasiEklaimDTO["mode"]): Partial<Record<IsianKonfigurasi, string>> {
  const g: Partial<Record<IsianKonfigurasi, string>> = {};
  const url = cekUrl(f.url, mode);
  const kunci = cekKunci(f.kunci);
  const bulan = cekBulan(f.bulan);
  if (url) g.url = url;
  if (kunci) g.kunci = kunci;
  if (bulan) g.bulan = bulan;
  return g;
}

/** Isian berubah dibanding konfigurasi tersimpan (termasuk teks bulan yang belum sah). */
export function isianBerubah(d: KonfigurasiEklaimDTO, f: DrafKonfigurasi): Set<IsianKonfigurasi> {
  const s = new Set<IsianKonfigurasi>();
  if (f.url.trim() !== (d.baseUrl ?? "")) s.add("url");
  if (f.kunci !== "") s.add("kunci");
  if (f.kodeTarif !== d.kodeTarif) s.add("kodeTarif");
  if (f.bulan.trim() !== bulanKeTeks(d.bulanWajibRme)) s.add("bulan");
  if (f.hcu !== d.hcuDihitungIcu) s.add("hcu");
  return s;
}

/** Payload PATCH — hanya field yang berubah + token versi. Panggil sesudah `cekSemua` lolos. */
export function bangunPerubahan(d: KonfigurasiEklaimDTO, f: DrafKonfigurasi): SimpanKonfigurasiInput {
  const ubah = isianBerubah(d, f);
  const out: SimpanKonfigurasiInput = { versi: d.versi };
  if (ubah.has("url")) out.baseUrl = f.url.trim() || null;
  if (ubah.has("kunci")) out.kunci = f.kunci;
  if (ubah.has("kodeTarif")) out.kodeTarif = f.kodeTarif;
  const bulan = teksKeBulan(f.bulan);
  if (ubah.has("bulan") && bulan && bulan !== d.bulanWajibRme) out.bulanWajibRme = bulan;
  if (ubah.has("hcu")) out.hcuDihitungIcu = f.hcu;
  return out;
}
