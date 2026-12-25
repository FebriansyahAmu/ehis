import { describe, expect, it } from "vitest";
import type { TrenParameterDTO } from "@/lib/schemas/lab/trenLab";
import { denganDelta, skalaTren, urutkanParameter } from "./skalaTren";

const parameter = (nilai: string[], p: Partial<TrenParameterDTO> = {}): TrenParameterDTO => ({
  kunci: "k", nama: "Kalium (K)", kategori: "Elektrolit", satuan: "mEq/L", rujukan: "3.5 – 5", nilaiMin: 3.5, nilaiMax: 5,
  titik: nilai.map((n, i) => ({
    labOrderId: `o${i}`, noOrder: `KJ-${i}`, waktu: `2026-12-0${i + 1}T00:00:00.000Z`, nilai: n, flag: null, divalidasi: true,
  })),
  ...p,
});

describe("denganDelta", () => {
  it("membandingkan dengan angka terakhir, melewati hasil yang bukan angka", () => {
    const titik = denganDelta(parameter(["4", "lisis", "5,2"]));
    expect(titik.map((t) => t.angka)).toEqual([4, null, 5.2]);
    expect(titik[1].delta).toBeNull();
    expect(titik[2].delta).toMatchObject({ selisih: 1.2, terpicu: true });
  });
});

describe("skalaTren", () => {
  it("menempatkan titik menurut waktu dan nilai, lengkap dengan pita rujukan", () => {
    const p = parameter(["2", "3.5", "6"]);
    const { titik, pita } = skalaTren(denganDelta(p), p);
    expect(titik.map((t) => t.x)).toEqual([0, 50, 100]);
    expect(titik.map((t) => t.y)).toEqual([100, 62.5, 0]);
    expect(pita).toEqual({ atas: 25, tinggi: 37.5 });
  });

  it("satu titik berada di tengah, tanpa angka tidak ada grafik", () => {
    const satu = parameter(["4"], { nilaiMin: null });
    expect(skalaTren(denganDelta(satu), satu)).toMatchObject({ titik: [{ x: 50 }], pita: null });
    const teks = parameter(["positif"]);
    expect(skalaTren(denganDelta(teks), teks)).toEqual({ titik: [], pita: null });
  });
});

describe("urutkanParameter", () => {
  it("mendahulukan parameter order yang dibuka", () => {
    const lama = parameter(["4"], { kunci: "lama" });
    const kini = parameter(["4", "5"], { kunci: "kini" });
    expect(urutkanParameter([lama, kini], "o1").map((p) => p.kunci)).toEqual(["kini", "lama"]);
  });
});
