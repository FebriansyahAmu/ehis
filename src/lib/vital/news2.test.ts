import { describe, expect, it } from "vitest";
import type { StatusKesadaran } from "./parameter";
import { hitungNews2 } from "./news2";
import { tanpaUkuran } from "./terkini";

const NORMAL = { respirasi: 16, spo2: 98, tdSistolik: 120, nadi: 80, suhu: 37 };
const hitung = (isi: object = {}, statusKesadaran: StatusKesadaran | null = "Compos_Mentis", umur: number | null = 50) =>
  hitungNews2({ vitalSigns: { ...tanpaUkuran().vitalSigns, ...NORMAL, ...isi }, statusKesadaran }, umur);

describe("NEWS2", () => {
  it.each([
    [{}, 0, "rendah"],
    [{ respirasi: 21, nadi: 91 }, 3, "rendah"],
    [{ spo2: 91 }, 3, "sedang"],
    [{ respirasi: 22, nadi: 112, suhu: 38.5 }, 5, "sedang"],
    [{ respirasi: 26, spo2: 92, tdSistolik: 88 }, 8, "tinggi"],
    [{ nadi: 0, respirasi: 0, tdSistolik: 30 }, 9, "tinggi"],
  ])("%o berskor %i (%s)", (isi, skor, tingkat) => {
    expect(hitung(isi)).toEqual({ keadaan: "ada", skor, tingkat });
  });

  it("kesadaran menurun menambah tiga dan paling rendah sedang", () => {
    expect(hitung({}, "Somnolen")).toEqual({ keadaan: "ada", skor: 3, tingkat: "sedang" });
  });

  it("tidak dihitung dari data yang tidak lengkap, dan menyebut yang kurang", () => {
    expect(hitung({ nadi: NaN })).toEqual({ keadaan: "kurang", kurang: ["nadi"] });
    expect(hitung({ spo2: null, suhu: null }, null)).toEqual({ keadaan: "kurang", kurang: ["SpO₂", "suhu", "kesadaran"] });
  });

  it("oksigen tambahan menambah dua, dan hanya diminta dari lembar pantau", () => {
    const dengan = (fio2: number | null) => hitungNews2({ vitalSigns: { ...tanpaUkuran().vitalSigns, ...NORMAL }, statusKesadaran: "Compos_Mentis", pantau: { fio2 } }, 50);
    expect(dengan(40)).toEqual({ keadaan: "ada", skor: 2, tingkat: "rendah" });
    expect(dengan(21)).toEqual({ keadaan: "ada", skor: 0, tingkat: "rendah" });
    expect(dengan(null)).toEqual({ keadaan: "kurang", kurang: ["FiO₂"] });
  });

  it("tidak dipakai untuk pasien di bawah 16 tahun", () => {
    expect(hitung({}, "Compos_Mentis", 15)).toEqual({ keadaan: "anak" });
    expect(hitung({}, "Compos_Mentis", 16).keadaan).toBe("ada");
  });
});
