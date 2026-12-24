import { describe, expect, it } from "vitest";
import { galatWaktuSelesai } from "./waktuSelesai";

const DITERIMA = "2026-12-24T09:15";

describe("galatWaktuSelesai", () => {
  it.each([
    ["menit yang sama", "2026-12-24T09:15"],
    ["sesudah diterima", "2026-12-24T10:05"],
    ["hari berikutnya dengan jam lebih awal", "2026-12-25T07:00"],
  ])("%s boleh", (_, waktu) => {
    expect(galatWaktuSelesai(waktu, DITERIMA)).toBeNull();
  });

  it.each([
    ["jam yang lebih awal", "2026-12-24T08:30"],
    ["hari sebelumnya dengan jam lebih akhir", "2026-12-23T23:00"],
  ])("%s ditolak dengan waktu pasien diterima", (_, waktu) => {
    expect(galatWaktuSelesai(waktu, DITERIMA)).toBe(
      "Waktu selesai tidak boleh sebelum pasien diterima, 24 Desember 2026 pukul 09.15",
    );
  });

  it("waktu meninggal boleh sebelum pasien diterima", () => {
    expect(galatWaktuSelesai("2026-12-24T08:30", DITERIMA, "Meninggal")).toBeNull();
    expect(galatWaktuSelesai("2026-12-24T08:30", DITERIMA, "Pulang")).not.toBeNull();
  });

  it("tidak membatasi kunjungan yang waktu diterimanya tidak tercatat", () => {
    expect(galatWaktuSelesai("2026-12-24T08:30", "")).toBeNull();
  });
});
