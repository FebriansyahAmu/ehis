import { describe, expect, it } from "vitest";
import { barisAkomodasi, jumlahAkomodasi, petaTarifKamar, tarifKamar } from "./akomodasi";

const tarif = petaTarifKamar([
  { kelas: "ICU", penjaminKode: "UMUM", harga: 1_500_000 },
  { kelas: "NICU", penjaminKode: "BPJS", harga: 1_300_000 },
  { kelas: "Kelas_2", penjaminKode: "UMUM", harga: 800_000 },
  { kelas: "Kelas_2", penjaminKode: "BPJS", harga: 0 },
]);

describe("tarif kamar", () => {
  it.each([
    ["Kelas_2", "Umum", 800_000],
    ["Kelas_2", "BPJS_PBI", 0],
    ["NICU", "BPJS_Non_PBI", 1_300_000],
    ["NICU", "Umum", 1_500_000],
    ["PICU", "BPJS_PBI", 1_500_000],
    ["VIP", "Umum", null],
    ["Isolasi", "Umum", null],
  ])("%s penjamin %s", (kelas, penjamin, harga) => {
    expect(tarifKamar(tarif, kelas, penjamin)).toBe(harga);
  });
});

describe("baris akomodasi", () => {
  const hari = [
    { tanggal: "2026-12-01", kelas: "ICU" },
    { tanggal: "2026-12-02", kelas: "Kelas_1" },
    { tanggal: "2026-12-03", kelas: null },
  ];

  it("ICU mengikuti ruangannya, bangsal dan hari tanpa kelas mengikuti hak kelas", () => {
    const dasar = { kelasHak: "Kelas_2", penjaminTipe: "Umum" };
    const baris = barisAkomodasi("k1", hari, tarif, { ...dasar, coverage: "Pasien" });
    expect(baris.map((b) => [b.nama, b.hargaSatuan, b.untariffed])).toEqual([
      ["Kamar ICU — 2026-12-01", 1_500_000, false],
      ["Kamar Kelas 2 — 2026-12-02", 800_000, false],
      ["Kamar Kelas 2 — 2026-12-03", 800_000, false],
    ]);
    expect(baris[0].sourceRef).toBe("akomodasi:k1:2026-12-01");
    expect(jumlahAkomodasi(hari, tarif, dasar)).toBe(3_100_000);
  });

  it("kelas tanpa tarif ditandai belum bertarif, bukan memakai angka tebakan", () => {
    const [, kelas1, ...lainnya] = barisAkomodasi("k1", hari, tarif, { kelasHak: null, penjaminTipe: "Umum", coverage: "Pasien" });
    expect(kelas1).toMatchObject({ nama: "Kamar Kelas 1 — 2026-12-02", hargaSatuan: 0, untariffed: true });
    expect(lainnya).toEqual([]);
  });
});
