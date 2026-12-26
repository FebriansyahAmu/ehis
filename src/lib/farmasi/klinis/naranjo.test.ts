import { describe, expect, it } from "vitest";
import { hitungNaranjo, NARANJO, type JawabanNaranjo } from "./naranjo";

const semua = (jawab: JawabanNaranjo) => Object.fromEntries(NARANJO.map((n) => [n.kode, jawab]));

describe("hitungNaranjo", () => {
  it("belum dinilai bila tidak ada jawaban", () => expect(hitungNaranjo({})).toBeNull());

  it("jawaban tidak diketahui bernilai nol", () => {
    expect(hitungNaranjo(semua("Tidak diketahui"))).toEqual({ skor: 0, tafsir: "Diragukan", terjawab: 10 });
  });

  it("menjumlahkan bobot ya dan tidak", () => {
    expect(hitungNaranjo(semua("Ya"))).toMatchObject({ skor: 8, tafsir: "Dapat terjadi" });
    expect(hitungNaranjo(semua("Tidak"))).toMatchObject({ skor: 1, tafsir: "Belum pasti" });
  });

  it("skor tertinggi masuk kategori pasti", () => {
    expect(hitungNaranjo({ ...semua("Ya"), n5: "Tidak", n6: "Tidak" })).toMatchObject({ skor: 13, tafsir: "Pasti" });
  });

  it.each([
    [{ n2: "Ya", n3: "Ya", n5: "Tidak" }, 5, "Dapat terjadi"],
    [{ n2: "Ya", n5: "Ya" }, 1, "Belum pasti"],
    [{ n2: "Tidak" }, -1, "Diragukan"],
  ] as const)("menafsirkan %o", (jawaban, skor, tafsir) => {
    expect(hitungNaranjo(jawaban)).toMatchObject({ skor, tafsir });
  });
});
