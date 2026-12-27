import { describe, expect, it } from "vitest";
import { palingKurang, persenTerisi, saringKesiapan, skorKesiapan, susunKesiapan, type ButirKesiapan } from "./kesiapan";

const BUTIR: ButirKesiapan[] = [
  { kunci: "obatDepo", terisi: 29, total: 29 },
  { kunci: "obatKfa", terisi: 17, total: 29 },
  { kunci: "laboratoriumLoinc", terisi: 0, total: 38 },
  { kunci: "parameterLoinc", terisi: 0, total: 88 },
  { kunci: "poliJadwal", terisi: 0, total: 0 },
];

describe("persen kelengkapan", () => {
  it("tidak pernah membulatkan ke 100 sebelum benar-benar lengkap", () => {
    expect(persenTerisi({ terisi: 999, total: 1000 })).toBe(99);
    expect(persenTerisi({ terisi: 1000, total: 1000 })).toBe(100);
  });

  it("menampilkan sedikitnya 1 persen bila sudah ada yang terisi", () => {
    expect(persenTerisi({ terisi: 1, total: 500 })).toBe(1);
    expect(persenTerisi({ terisi: 0, total: 500 })).toBe(0);
    expect(persenTerisi({ terisi: 0, total: 0 })).toBe(0);
  });
});

describe("daftar kesiapan", () => {
  it("mengurutkan dari yang paling kurang dan melewati data yang belum ada", () => {
    expect(susunKesiapan(BUTIR).map(({ kunci }) => kunci)).toEqual(["parameterLoinc", "laboratoriumLoinc", "obatKfa", "obatDepo"]);
  });

  it("menghitung skor sebagai rata-rata tiap butir", () => {
    expect(skorKesiapan(susunKesiapan(BUTIR))).toBe(39);
    expect(skorKesiapan([])).toBeNull();
  });

  it("mendahulukan satu butir dari tiap kelompok saat menunjuk yang paling kurang", () => {
    const daftar = susunKesiapan([...BUTIR, { kunci: "dokterStr", terisi: 5, total: 7 }]);
    expect(palingKurang(daftar, 2).map(({ kunci }) => kunci)).toEqual(["parameterLoinc", "dokterStr"]);
    expect(palingKurang(daftar, 3).map(({ kunci }) => kunci)).toEqual(["parameterLoinc", "dokterStr", "laboratoriumLoinc"]);
    expect(palingKurang(daftar, 9)).toHaveLength(4);
  });

  it("menyaring yang belum lengkap dan menurut kelompok", () => {
    const daftar = susunKesiapan(BUTIR);
    expect(saringKesiapan(daftar, "kurang")).toHaveLength(3);
    expect(saringKesiapan(daftar, "semua")).toHaveLength(4);
    expect(saringKesiapan(daftar, "layanan").map(({ kunci }) => kunci)).toEqual(["obatDepo"]);
  });
});
