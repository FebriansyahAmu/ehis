import { describe, expect, it } from "vitest";
import { jadwalPantau, tekananRataRata } from "./pantauan";

const jam = (teks: string) => new Date(`2026-12-31T${teks}:00.000Z`);

describe("jadwalPantau", () => {
  it.each([
    ["ICU", "08:30", "09:30", 0],
    ["ICU", "08:30", "09:31", 1],
    ["NICU", "08:00", "10:15", 75],
    ["HCU", "08:00", "10:00", 0],
    ["HCU", "08:00", "10:20", 20],
  ] as const)("%s yang terakhir diukur %s dan dilihat %s lewat %i menit", (jenis, terakhir, kini, lewat) => {
    const jadwal = jadwalPantau({ jenis, masukAt: jam("06:00"), terakhirAt: jam(terakhir), kini: jam(kini) });
    expect(jadwal.lewatMenit).toBe(lewat);
  });

  it("menghitung dari waktu masuk bila tanda vital terakhir dari ruangan sebelumnya", () => {
    const jadwal = jadwalPantau({ jenis: "ICU", masukAt: jam("09:00"), terakhirAt: jam("06:00"), kini: jam("09:40") });
    expect(jadwal).toEqual({ jatuhTempoAt: jam("10:00"), lewatMenit: 0 });
  });

  it("menghitung dari waktu masuk bila belum pernah diukur", () => {
    expect(jadwalPantau({ jenis: "ICU", masukAt: jam("06:00"), terakhirAt: null, kini: jam("08:00") }).lewatMenit).toBe(60);
  });
});

describe("tekananRataRata", () => {
  it.each([[120, 80, 93], [90, 60, 70], [80, 40, 53]])("%i/%i menjadi %i", (sistolik, diastolik, rata) => {
    expect(tekananRataRata(sistolik, diastolik)).toBe(rata);
  });

  it("kosong bila tekanan darah belum diukur", () => {
    expect(tekananRataRata(0, 0)).toBeNull();
    expect(tekananRataRata(120, 0)).toBeNull();
  });
});
