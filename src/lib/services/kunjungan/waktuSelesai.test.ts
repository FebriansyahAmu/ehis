import { describe, expect, it } from "vitest";
import { bacaWaktuSelesai, palingAwalDiterima } from "./waktuSelesai";

const DITERIMA = new Date("2026-12-24T02:15:42.000Z");

describe("bacaWaktuSelesai", () => {
  it("membaca jam isian sebagai jam rumah sakit", () => {
    expect(bacaWaktuSelesai("2026-12-24T10:05", DITERIMA)).toEqual(new Date("2026-12-24T03:05:00.000Z"));
  });

  it("waktu meninggal boleh sebelum pasien diterima", () => {
    expect(bacaWaktuSelesai("2026-12-24T08:30", DITERIMA, "Meninggal")).toEqual(new Date("2026-12-24T01:30:00.000Z"));
  });

  it("menolak waktu sebelum pasien diterima", () => {
    expect(() => bacaWaktuSelesai("2026-12-24T08:30", DITERIMA)).toThrow("24 Desember 2026 pukul 09.15");
  });

  it("menolak isian yang bukan waktu", () => {
    expect(() => bacaWaktuSelesai("besok", DITERIMA)).toThrow("Waktu selesai tidak valid");
  });

  it("isian kosong diserahkan ke pemanggil, waktu diterima yang kosong tidak membatasi", () => {
    expect(bacaWaktuSelesai(undefined, DITERIMA)).toBeUndefined();
    expect(bacaWaktuSelesai("2026-12-24T08:30", null)).toEqual(new Date("2026-12-24T01:30:00.000Z"));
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
