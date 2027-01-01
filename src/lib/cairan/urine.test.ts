import { describe, expect, it } from "vitest";
import { lajuUrine, urineKurang } from "./urine";

const MULAI = Date.parse("2027-01-02T00:00Z");
const pada = (jam: number) => MULAI + jam * 3_600_000;
const perJam = (...volume: number[]) => volume.map((v, i) => ({ pada: pada(i), volume: v }));

describe("urine per kilogram per jam", () => {
  it("dihitung sejak catatan urine sebelumnya", () => {
    expect(lajuUrine([{ pada: pada(0), volume: 300 }, { pada: pada(2), volume: 120 }], 60)).toEqual([{ pada: pada(2), jam: 2, perKgJam: 1, kurangJam: 0 }]);
    expect(lajuUrine(perJam(50), 60)).toEqual([]);
  });

  it("tidak dihitung bila beratnya belum diukur atau jaraknya lebih dari 12 jam", () => {
    expect(lajuUrine(perJam(50, 50), null)).toEqual([]);
    expect(lajuUrine([{ pada: pada(0), volume: 50 }, { pada: pada(13), volume: 50 }], 60)).toEqual([]);
  });

  it("catatan yang berdekatan dianggap satu kali ukur", () => {
    const laju = lajuUrine([...perJam(50, 20), { pada: pada(1.1), volume: 40 }], 60);
    expect(laju).toEqual([{ pada: pada(1), jam: 1, perKgJam: 1, kurangJam: 0 }]);
  });

  it("ditandai sesudah enam jam berturut-turut kurang", () => {
    const laju = lajuUrine(perJam(50, 20, 20, 20, 20, 20, 20, 20), 60);
    expect(laju.map(urineKurang)).toEqual([false, false, false, false, false, true, true]);
  });

  it("satu jam yang cukup mengulang hitungannya", () => {
    const laju = lajuUrine(perJam(50, 20, 20, 20, 60, 20, 20, 20), 60);
    expect(laju.some(urineKurang)).toBe(false);
  });

  it("satu catatan untuk delapan jam juga bisa kurang", () => {
    expect(lajuUrine([{ pada: pada(0), volume: 100 }, { pada: pada(8), volume: 150 }], 60).map(urineKurang)).toEqual([true]);
  });

  it("anuria tercatat sebagai nol", () => {
    expect(lajuUrine(perJam(50, 0), 60)).toMatchObject([{ perKgJam: 0, kurangJam: 1 }]);
  });
});
