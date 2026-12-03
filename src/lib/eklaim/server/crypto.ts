/**
 * Pipeline kriptografi E-Klaim — SATU fungsi enkripsi + SATU fungsi dekripsi untuk semua method
 * (C-T2/C-T3 · EKL-R6). Setara contoh PHP manual (`inacbg_encrypt` / `inacbg_decrypt`):
 *
 *   enkripsi : AES-256-CBC(PKCS#7, IV acak 16 B) → sig = HMAC-SHA256(ciphertext, kunci)[0..10)
 *              → base64(sig ‖ IV ‖ ciphertext) dipotong 76 karakter + "\r\n" (chunk_split PHP)
 *   dekripsi : base64 → sig[0..10) · IV[10..26) · ct[26..) → bandingkan sig WAKTU KONSTAN
 *              (timingSafeEqual) → TIDAK cocok = galat, ciphertext tidak didekripsi.
 *
 * Fungsi murni tanpa `server-only` agar bisa diuji unit — kunci SELALU lewat parameter (tidak ada
 * rahasia di modul ini). Pemanggil (client.ts) memang server-only.
 */

import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const PANJANG_SIG = 10;
const PANJANG_IV = 16;
const BLOK_AES = 16;

export const PENANDA_AWAL = "----BEGIN ENCRYPTED DATA----";
export const PENANDA_AKHIR = "----END ENCRYPTED DATA----";

/** Galat kriptografi — dipetakan ke kelas galat "konfigurasi" (C-E1) oleh klien. */
export class EklaimCryptoError extends Error {
  /** `SIGNATURE_NOT_MATCH` = kunci berbeda / data dirusak. `FORMAT` = bukan blok terenkripsi sah. */
  readonly jenis: "SIGNATURE_NOT_MATCH" | "FORMAT" | "KUNCI";
  constructor(jenis: EklaimCryptoError["jenis"], pesan: string) {
    super(pesan);
    this.name = "EklaimCryptoError";
    this.jenis = jenis;
  }
}

/** 64 karakter hex → 32 byte (AES-256). */
export function kunciDariHex(hex: string): Buffer {
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new EklaimCryptoError("KUNCI", "Kunci E-Klaim harus 64 karakter hex");
  return Buffer.from(hex, "hex");
}

/** Setara PHP `chunk_split($s)`: potongan 76 karakter, tiap potongan diakhiri "\r\n". */
export function potong76(b64: string): string {
  let out = "";
  for (let i = 0; i < b64.length; i += 76) out += `${b64.slice(i, i + 76)}\r\n`;
  return out;
}

function tandaTangan(ciphertext: Buffer, kunci: Buffer): Buffer {
  return createHmac("sha256", kunci).update(ciphertext).digest().subarray(0, PANJANG_SIG);
}

/** Enkripsi plaintext (JSON UTF-8) → string base64 terpotong. `iv` hanya diisi oleh uji unit. */
export function enkripsi(plaintext: string, kunci: Buffer, iv: Buffer = randomBytes(PANJANG_IV)): string {
  if (iv.length !== PANJANG_IV) throw new EklaimCryptoError("FORMAT", "IV harus 16 byte");
  const cipher = createCipheriv("aes-256-cbc", kunci, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return potong76(Buffer.concat([tandaTangan(ct, kunci), iv, ct]).toString("base64"));
}

/** Dekripsi blok base64 (boleh ber-spasi/baris baru). Signature diverifikasi sebelum dekripsi. */
export function dekripsi(teks: string, kunci: Buffer): string {
  const bersih = teks.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(bersih)) throw new EklaimCryptoError("FORMAT", "Respons bukan base64");
  const raw = Buffer.from(bersih, "base64");
  if (raw.length < PANJANG_SIG + PANJANG_IV + BLOK_AES || (raw.length - PANJANG_SIG - PANJANG_IV) % BLOK_AES !== 0) {
    throw new EklaimCryptoError("FORMAT", "Panjang blok terenkripsi tidak sah");
  }
  const sig = raw.subarray(0, PANJANG_SIG);
  const iv = raw.subarray(PANJANG_SIG, PANJANG_SIG + PANJANG_IV);
  const ct = raw.subarray(PANJANG_SIG + PANJANG_IV);
  if (!timingSafeEqual(sig, tandaTangan(ct, kunci))) {
    throw new EklaimCryptoError("SIGNATURE_NOT_MATCH", "Signature respons E-Klaim tidak cocok — kunci berbeda atau data rusak");
  }
  try {
    const d = createDecipheriv("aes-256-cbc", kunci, iv);
    return Buffer.concat([d.update(ct), d.final()]).toString("utf8");
  } catch {
    throw new EklaimCryptoError("FORMAT", "Gagal mendekripsi respons E-Klaim (padding)");
  }
}

/**
 * Ambil isi di antara `----BEGIN ENCRYPTED DATA----` … `----END ENCRYPTED DATA----` (C-T3 langkah 1).
 * null = penanda tidak ada (mis. galat plaintext dari server atau mode debug).
 */
export function ambilBlok(body: string): string | null {
  const a = body.indexOf(PENANDA_AWAL);
  const z = body.indexOf(PENANDA_AKHIR, a + PENANDA_AWAL.length);
  if (a < 0 || z < 0) return null;
  return body.slice(a + PENANDA_AWAL.length, z);
}

/** Bungkus blok respons seperti ws.php (dipakai ws.php tiruan). */
export function bungkusBlok(b64: string): string {
  return `${PENANDA_AWAL}\n${b64}${b64.endsWith("\n") ? "" : "\n"}${PENANDA_AKHIR}\n`;
}
