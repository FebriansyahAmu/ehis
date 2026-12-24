import { describe, expect, it } from "vitest";
import { KIRIM_TASK, TUTUP_ANTREAN, intervalMs } from "./interval";

describe("intervalMs", () => {
  it.each([
    ["tidak diisi", undefined, 30_000],
    ["kosong", "  ", 30_000],
    ["nol", "0", 0],
    ["negatif", "-5", 0],
    ["tidak terbaca", "abc", 0],
    ["terlalu cepat", "500", 10_000],
    ["wajar", "45000", 45_000],
  ])("%s", (_, teks, hasil) => {
    expect(intervalMs(teks, KIRIM_TASK)).toBe(hasil);
  });

  it("penutupan antrean berjalan tiap 15 menit, paling cepat tiap menit", () => {
    expect(intervalMs(undefined, TUTUP_ANTREAN)).toBe(900_000);
    expect(intervalMs("1000", TUTUP_ANTREAN)).toBe(60_000);
  });
});
