import { describe, expect, it } from "vitest";
import { galatWaktuSelesai } from "./waktuSelesai";

const BATAS = { diterima: "2026-12-24T09:15", kini: "2026-12-25T12:00" };

describe("galatWaktuSelesai", () => {
  it.each([
    ["menit yang sama", "2026-12-24T09:15"],
    ["sesudah diterima", "2026-12-24T10:05"],
    ["hari berikutnya dengan jam lebih awal", "2026-12-25T07:00"],
    ["jam sekarang", "2026-12-25T12:00"],
  ])("%s boleh", (_, waktu) => {
    expect(galatWaktuSelesai(waktu, BATAS)).toBeNull();
  });

  it.each([
    ["jam yang lebih awal", "2026-12-24T08:30"],
    ["hari sebelumnya dengan jam lebih akhir", "2026-12-23T23:00"],
  ])("%s ditolak dengan waktu pasien diterima", (_, waktu) => {
    expect(galatWaktuSelesai(waktu, BATAS)).toBe(
      "Waktu selesai tidak boleh sebelum pasien diterima, 24 Desember 2026 pukul 09.15",
    );
  });

  it.each([
    ["besok", "2026-12-26T07:00"],
    ["satu menit lagi", "2026-12-25T12:01"],
  ])("%s ditolak, juga untuk pasien meninggal", (_, waktu) => {
    expect(galatWaktuSelesai(waktu, BATAS)).toContain("sesudah jam sekarang");
    expect(galatWaktuSelesai(waktu, { ...BATAS, disposisi: "Meninggal" })).toContain("sesudah jam sekarang");
  });

  it("waktu meninggal boleh sebelum pasien diterima", () => {
    expect(galatWaktuSelesai("2026-12-24T08:30", { ...BATAS, disposisi: "Meninggal" })).toBeNull();
    expect(galatWaktuSelesai("2026-12-24T08:30", { ...BATAS, disposisi: "Pulang" })).not.toBeNull();
  });

  it("tidak membatasi kunjungan yang waktu diterimanya tidak tercatat", () => {
    expect(galatWaktuSelesai("2026-12-24T08:30", { ...BATAS, diterima: "" })).toBeNull();
  });
});
