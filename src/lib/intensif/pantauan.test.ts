import { describe, expect, it } from "vitest";
import { jadwalPantau, jedaPantauMenit } from "./pantauan";

const jam = (teks: string) => new Date(`2026-12-31T${teks}:00.000Z`);

describe("jadwalPantau", () => {
  it.each([
    ["ICU", "08:30", "09:30", 0],
    ["ICU", "08:30", "09:31", 1],
    ["NICU", "08:00", "10:15", 75],
    ["HCU", "08:00", "10:00", 0],
    ["HCU", "08:00", "10:20", 20],
  ] as const)("%s yang terakhir diukur %s dan dilihat %s lewat %i menit", (jenis, terakhir, kini, lewat) => {
    const jadwal = jadwalPantau({ jedaMenit: jedaPantauMenit(jenis), masukAt: jam("06:00"), terakhirAt: jam(terakhir), kini: jam(kini) });
    expect(jadwal.lewatMenit).toBe(lewat);
  });

  it("menghitung dari waktu masuk bila tanda vital terakhir dari ruangan sebelumnya", () => {
    const jadwal = jadwalPantau({ jedaMenit: 60, masukAt: jam("09:00"), terakhirAt: jam("06:00"), kini: jam("09:40") });
    expect(jadwal).toEqual({ jatuhTempoAt: jam("10:00"), lewatMenit: 0 });
  });

  it("menghitung dari waktu masuk bila belum pernah diukur", () => {
    expect(jadwalPantau({ jedaMenit: 60, masukAt: jam("06:00"), terakhirAt: null, kini: jam("08:00") }).lewatMenit).toBe(60);
  });
});
