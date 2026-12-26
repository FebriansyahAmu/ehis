import { describe, expect, it } from "vitest";
import { putusanTambahan, spesimenSama, tulisUmur, type SampelAda } from "./tambahan";

const KINI = new Date("2026-12-26T06:00:00Z");
const sampel = (jamLalu: number, ...spesimen: string[]): SampelAda => ({
  diterimaAt: new Date(KINI.getTime() - jamLalu * 3_600_000),
  spesimen,
});

describe("spesimenSama", () => {
  it.each([
    ["Serum", "Serum (puasa 9–12 jam)", true],
    ["Plasma NaF / serum", "Serum", true],
    ["Plasma sitrat", "Plasma sitrat 3.2%", true],
    ["Plasma sitrat", "Plasma NaF / serum", false],
    ["Darah EDTA", "Serum", false],
    [null, "Serum", false],
  ])("%s dan %s: %s", (a, b, sama) => {
    expect(spesimenSama(a, b)).toBe(sama);
  });
});

describe("putusanTambahan", () => {
  it("membolehkan sampel yang sama dan masih dalam batas umur", () => {
    expect(putusanTambahan({ spesimen: "Serum", batasJam: 4 }, sampel(3, "Serum"), KINI)).toEqual({ izin: "boleh", sebab: null });
  });

  it("menolak sampel yang melewati batas umur", () => {
    const putusan = putusanTambahan({ spesimen: "Serum", batasJam: 4 }, sampel(5, "Serum"), KINI);
    expect(putusan).toEqual({ izin: "tolak", sebab: "Sampel sudah 5 jam, batasnya 4 jam. Perlu sampel baru." });
  });

  it("menolak pemeriksaan yang selalu perlu sampel baru", () => {
    expect(putusanTambahan({ spesimen: "Serum", batasJam: 0 }, sampel(0, "Serum"), KINI).izin).toBe("tolak");
  });

  it("meminta alasan bila sampelnya beda atau batasnya belum diatur", () => {
    expect(putusanTambahan({ spesimen: "Darah EDTA", batasJam: 4 }, sampel(1, "Serum"), KINI).izin).toBe("alasan");
    expect(putusanTambahan({ spesimen: "Serum", batasJam: null }, sampel(1, "Serum"), KINI).izin).toBe("alasan");
  });

  it("menolak karena umur walaupun jenis sampelnya beda", () => {
    expect(putusanTambahan({ spesimen: "Darah EDTA", batasJam: 4 }, sampel(9, "Serum"), KINI).izin).toBe("tolak");
  });
});

describe("tulisUmur", () => {
  it.each([[0.5, "30 menit"], [3.9, "3 jam"], [47, "47 jam"], [50, "2 hari"]])("%d jam ditulis %s", (jam, tulisan) => {
    expect(tulisUmur(jam)).toBe(tulisan);
  });
});
