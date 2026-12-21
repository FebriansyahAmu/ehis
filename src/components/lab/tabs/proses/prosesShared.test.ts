import { describe, expect, it } from "vitest";
import type { HasilItem } from "../../labShared";
import { ambangKritis, deltaDari, flagDari, identitasCukup, normalAngka, ringkasHasil } from "./prosesShared";

const baris = (p: Partial<HasilItem>): HasilItem => ({
  kode: "K", nama: "Kalium", kategori: "Kimia Klinik", satuan: "mmol/L", rujukanStr: "3,5–5,0",
  nilaiMin: 3.5, nilaiMax: 5, criticalLow: 2.5, criticalHigh: 6.5, ...p,
});

describe("identitasCukup", () => {
  it("nama wajib + satu penanda lain", () => {
    expect(identitasCukup({ nama: true, tglLahir: true, noRm: false })).toBe(true);
    expect(identitasCukup({ nama: true, tglLahir: false, noRm: true })).toBe(true);
    expect(identitasCukup({ nama: true, tglLahir: false, noRm: false })).toBe(false);
    expect(identitasCukup({ nama: false, tglLahir: true, noRm: true })).toBe(false);
  });
});

describe("normalAngka & flagDari", () => {
  it("desimal berkoma dibaca sebagai angka", () => {
    expect(normalAngka(" 5,4 ")).toBe("5.4");
    expect(normalAngka("positif")).toBe("positif");
    expect(flagDari(baris({ nilai: "5,4" }))).toBe("H");
    expect(flagDari(baris({ nilai: "7,1" }))).toBe("C");
    expect(flagDari(baris({ nilai: "4" }))).toBe("N");
  });
});

describe("ringkasHasil", () => {
  it("menghitung terisi, kosong, abnormal, kritis", () => {
    const r = ringkasHasil([baris({ nilai: "4" }), baris({ nilai: "5,4" }), baris({ nilai: "2" }), baris({})]);
    expect(r).toEqual({ total: 4, terisi: 3, kosong: 1, abnormal: 1, kritis: 1 });
  });
});

describe("ambangKritis", () => {
  it("menyebut batas yang dilampaui", () => {
    expect(ambangKritis(baris({ nilai: "7" }))).toBe("> 6.5 mmol/L");
    expect(ambangKritis(baris({ nilai: "2" }))).toBe("< 2.5 mmol/L");
  });
});

describe("deltaDari", () => {
  it("kosong bila tidak ada hasil sebelumnya atau nilai bukan angka", () => {
    expect(deltaDari(baris({ nilai: "4" }), undefined)).toBeNull();
    expect(deltaDari(baris({ nilai: "positif" }), { nilai: "4", waktu: "2026-12-01T00:00:00Z", noOrder: "L1" })).toBeNull();
  });
});
