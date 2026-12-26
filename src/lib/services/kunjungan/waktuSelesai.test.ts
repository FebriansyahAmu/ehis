import { describe, expect, it } from "vitest";
import { bacaWaktuSelesai, palingAwalDiterima } from "./waktuSelesai";

const DITERIMA = new Date("2026-12-24T02:15:42.000Z");
const KINI = new Date("2026-12-24T05:00:30.000Z");
const BATAS = { diterima: DITERIMA, kini: KINI };

describe("bacaWaktuSelesai", () => {
  it("membaca jam isian sebagai jam rumah sakit", () => {
    expect(bacaWaktuSelesai("2026-12-24T10:05", BATAS)).toEqual(new Date("2026-12-24T03:05:00.000Z"));
  });

  it("waktu meninggal boleh sebelum pasien diterima", () => {
    expect(bacaWaktuSelesai("2026-12-24T08:30", { ...BATAS, disposisi: "Meninggal" })).toEqual(new Date("2026-12-24T01:30:00.000Z"));
  });

  it("menolak waktu sebelum pasien diterima", () => {
    expect(() => bacaWaktuSelesai("2026-12-24T08:30", BATAS)).toThrow("24 Desember 2026 pukul 09.15");
  });

  it("menolak tanggal besok", () => {
    expect(() => bacaWaktuSelesai("2026-12-25T08:30", BATAS)).toThrow("sesudah jam sekarang");
    expect(() => bacaWaktuSelesai("2026-12-25T08:30", { ...BATAS, diterima: null })).toThrow("sesudah jam sekarang");
  });

  it("jam perangkat yang sedikit lebih cepat dicatat sebagai jam server", () => {
    expect(bacaWaktuSelesai("2026-12-24T12:03", BATAS)).toEqual(KINI);
    expect(() => bacaWaktuSelesai("2026-12-24T12:06", BATAS)).toThrow("sesudah jam sekarang");
  });

  it("menolak isian yang bukan waktu", () => {
    expect(() => bacaWaktuSelesai("besok", BATAS)).toThrow("Waktu selesai tidak valid");
  });

  it("isian kosong diserahkan ke pemanggil, waktu diterima yang kosong tidak membatasi", () => {
    expect(bacaWaktuSelesai(undefined, BATAS)).toBeUndefined();
    expect(bacaWaktuSelesai("2026-12-24T08:30", { ...BATAS, diterima: null })).toEqual(new Date("2026-12-24T01:30:00.000Z"));
  });
});

describe("palingAwalDiterima", () => {
  const MENIT_YANG_SAMA = new Date("2026-12-24T02:15:00.000Z");
  const SESUDAH = new Date("2026-12-24T03:05:00.000Z");

  it("kunjungan tidak pernah selesai sebelum mulai dilayani", () => {
    expect(palingAwalDiterima(MENIT_YANG_SAMA, DITERIMA)).toEqual(DITERIMA);
    expect(palingAwalDiterima(SESUDAH, DITERIMA)).toEqual(SESUDAH);
    expect(palingAwalDiterima(MENIT_YANG_SAMA, null)).toEqual(MENIT_YANG_SAMA);
  });
});
