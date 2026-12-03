// Uji pulang-pergi pipeline kriptografi E-Klaim (EKL-R6). Vektor PHP resmi menyusul saat instance
// E-Klaim uji tersedia (PRD Q-E1) — uji ini memastikan susunan sig(10) ‖ IV(16) ‖ ciphertext,
// potongan 76 karakter, dan penolakan signature yang tidak cocok.

import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { EklaimCryptoError, ambilBlok, bungkusBlok, dekripsi, enkripsi, kunciDariHex, potong76 } from "./crypto";

const KUNCI = kunciDariHex("a".repeat(64));
const KUNCI_LAIN = kunciDariHex("b".repeat(64));
const PAYLOAD = JSON.stringify({ metadata: { method: "new_claim" }, data: { nomor_sep: "0301R0011225V000001" } });

describe("crypto E-Klaim", () => {
  it("pulang-pergi enkripsi → dekripsi menghasilkan plaintext semula", () => {
    expect(dekripsi(enkripsi(PAYLOAD, KUNCI), KUNCI)).toBe(PAYLOAD);
  });

  it("susunan biner = HMAC(ct)[0..10) ‖ IV ‖ ct", () => {
    const iv = Buffer.alloc(16, 7);
    const raw = Buffer.from(enkripsi(PAYLOAD, KUNCI, iv).replace(/\s+/g, ""), "base64");
    expect(raw.subarray(10, 26).equals(iv)).toBe(true);
    const ct = raw.subarray(26);
    expect(raw.subarray(0, 10).equals(createHmac("sha256", KUNCI).update(ct).digest().subarray(0, 10))).toBe(true);
  });

  it("base64 dipotong 76 karakter + CRLF seperti chunk_split PHP", () => {
    const keluaran = enkripsi(PAYLOAD.repeat(5), KUNCI);
    const baris = keluaran.split("\r\n");
    expect(baris.at(-1)).toBe("");
    expect(baris.slice(0, -2).every((b) => b.length === 76)).toBe(true);
    expect(potong76("x".repeat(80))).toBe(`${"x".repeat(76)}\r\nxxxx\r\n`);
  });

  it("kunci berbeda → SIGNATURE_NOT_MATCH tanpa mendekripsi", () => {
    const blok = enkripsi(PAYLOAD, KUNCI);
    expect(() => dekripsi(blok, KUNCI_LAIN)).toThrowError(EklaimCryptoError);
    try {
      dekripsi(blok, KUNCI_LAIN);
    } catch (e) {
      expect((e as EklaimCryptoError).jenis).toBe("SIGNATURE_NOT_MATCH");
    }
  });

  it("blok di antara penanda BEGIN/END diambil utuh", () => {
    const blok = enkripsi(PAYLOAD, KUNCI);
    const isi = ambilBlok(`header\n${bungkusBlok(blok)}`);
    expect(isi).not.toBeNull();
    expect(dekripsi(isi ?? "", KUNCI)).toBe(PAYLOAD);
    expect(ambilBlok('{"metadata":{"code":400}}')).toBeNull();
  });

  it("kunci bukan 64 hex ditolak", () => {
    expect(() => kunciDariHex("abc")).toThrowError(EklaimCryptoError);
  });
});
