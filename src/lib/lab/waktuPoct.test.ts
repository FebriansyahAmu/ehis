import { describe, expect, it } from "vitest";
import { galatWaktuPoct } from "./waktuPoct";

const acuan = { kini: new Date("2026-12-26T06:00:00Z"), tiba: new Date("2026-12-26T02:00:00Z") };

describe("galatWaktuPoct", () => {
  it.each([
    ["2026-12-26T05:59:00Z", null],
    ["2026-12-26T06:04:00Z", null],
    ["2026-12-26T00:30:00Z", null],
    ["2026-12-26T06:10:00Z", "Waktu pemeriksaan belum terjadi"],
    ["2026-12-25T23:00:00Z", "Waktu pemeriksaan sebelum pasien datang di kunjungan ini"],
  ])("%s: %s", (waktu, galat) => {
    expect(galatWaktuPoct(new Date(waktu), acuan)).toBe(galat);
  });
});
