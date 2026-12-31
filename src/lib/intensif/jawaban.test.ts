import { describe, expect, it } from "vitest";
import { periksaJawaban, perluAlasanJawaban, perluJawaban, tulisKeputusan } from "./jawaban";

const isi = (jawaban: "Terima" | "Tunda" | "Tolak" | null, alasan = "", prioritas: 1 | null = null) => ({ jawaban, alasan, prioritas });
const DUA = { jumlah: 5, terpenuhi: 2 };
const NIHIL = { jumlah: 5, terpenuhi: 0 };

describe("jawaban permintaan masuk intensif", () => {
  it("hanya diminta saat pasien masuk ke jenis ruangan intensif yang berbeda", () => {
    expect(perluJawaban("Kelas_1", "ICU")).toBe(true);
    expect(perluJawaban(null, "HCU")).toBe(true);
    expect(perluJawaban("HCU", "ICU")).toBe(true);
    expect(perluJawaban("ICU", "ICU")).toBe(false);
    expect(perluJawaban("ICU", "Kelas_1")).toBe(false);
    expect(perluJawaban("Kelas_1", null)).toBe(false);
  });

  it("menunda dan menolak selalu memerlukan alasan", () => {
    expect(periksaJawaban(isi("Tunda"), null)).toHaveProperty("alasan");
    expect(periksaJawaban(isi("Tolak", "  "), DUA)).toHaveProperty("alasan");
    expect(periksaJawaban(isi("Tolak", "Bed penuh"), null)).toEqual({});
  });

  it("menerima dengan kriteria memerlukan prioritas, dan alasan bila tidak ada kriteria yang terpenuhi", () => {
    expect(Object.keys(periksaJawaban(isi("Terima"), DUA))).toEqual(["prioritas"]);
    expect(periksaJawaban(isi("Terima", "", 1), DUA)).toEqual({});
    expect(Object.keys(periksaJawaban(isi("Terima", "", 1), NIHIL))).toEqual(["alasan"]);
    expect([perluAlasanJawaban("Terima", DUA), perluAlasanJawaban("Terima", NIHIL), perluAlasanJawaban(null, NIHIL)]).toEqual([false, true, false]);
  });

  it("menerima tanpa menilai kriteria tidak menahan pasien", () => {
    expect(periksaJawaban(isi("Terima"), null)).toEqual({});
    expect(periksaJawaban(isi(null), null)).toHaveProperty("jawaban");
  });

  it("menulis keputusan untuk ditampilkan", () => {
    const dasar = { arah: "Masuk" as const, jawaban: null, darurat: false, memenuhi: null, prioritas: null };
    expect(tulisKeputusan({ ...dasar, jawaban: "Terima", darurat: true })).toBe("Diterima sebagai darurat");
    expect(tulisKeputusan({ ...dasar, jawaban: "Terima", memenuhi: true, prioritas: 2 })).toBe("Diterima, prioritas 2");
    expect(tulisKeputusan({ ...dasar, jawaban: "Tolak" })).toBe("Ditolak");
    expect(tulisKeputusan({ ...dasar, memenuhi: true, prioritas: 1 })).toMatch(/, prioritas 1$/);
  });
});
