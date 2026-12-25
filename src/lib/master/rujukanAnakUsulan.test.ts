import { describe, expect, it } from "vitest";
import { pilihRujukan } from "@/lib/lab/rujukanUmur";
import { hitungUmur } from "@/lib/pasien/usia";
import { RujukanRowInput } from "@/lib/schemas/master/labTest";
import { RUJUKAN_ANAK_USULAN } from "./rujukanAnakUsulan";

const HARI_INI = "2026-12-26";
const HARI_PERIKSA = [HARI_INI, "2024-12-31", "2025-03-01"];
const lahirSebelum = (hari: number, periksa = HARI_INI) => new Date(Date.parse(periksa) - hari * 86_400_000).toISOString();
const HARI_UJI = [...Array.from({ length: 800 }, (_, i) => i), ...Array.from({ length: 190 }, (_, i) => 800 + i * 30)];
const TANPA_BATAS_BAWAH = new Set(["Bilirubin Total"]);

describe("usulan rujukan anak", () => {
  it.each(RUJUKAN_ANAK_USULAN.map((u) => [u.parameter, u.baris] as const))("%s: isinya sah dan umurnya tidak berlubang", (parameter, baris) => {
    for (const b of baris) expect(RujukanRowInput.safeParse(b).error?.message).toBeUndefined();
    const kosong = HARI_PERIKSA.flatMap((periksa) => HARI_UJI.filter((hari) => {
      const umur = hitungUmur(lahirSebelum(hari, periksa), periksa);
      return umur && umur.tahun <= 16 && (["L", "P"] as const).some((gender) => !pilihRujukan(baris, { gender, umur }));
    }));
    expect(kosong.filter((hari) => !(TANPA_BATAS_BAWAH.has(parameter) && hari < 14))).toEqual([]);
  });

  it("bayi dan remaja mendapat baris yang tepat", () => {
    const [hemoglobin] = RUJUKAN_ANAK_USULAN;
    const pilih = (hari: number, gender: "L" | "P") => {
      const hasil = pilihRujukan(hemoglobin.baris, { gender, umur: hitungUmur(lahirSebelum(hari), HARI_INI) });
      return hasil && [hasil.rujukan.low, hasil.rujukan.high];
    };
    expect(pilih(30, "L")).toEqual([10, 18]);
    expect(pilih(31, "L")).toEqual([9.5, 14]);
    expect(pilih(5_000, "L")).toEqual([13, 16]);
    expect(pilih(5_000, "P")).toEqual([12, 16]);
  });
});
