import { describe, expect, it } from "vitest";
import { ACUAN_KRITERIA } from "@/lib/intensif/kriteria/acuan";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { dariKriteria, periksaIsian, pilihParameter } from "./isianKriteria";

const SEMUA = Object.values(ACUAN_KRITERIA).flatMap(({ masuk, keluar }) => [...masuk, ...keluar]);
const isi = { ...dariKriteria(null), kelompok: "Napas" as const, teks: "Laju napas tidak stabil", otomatis: true };

describe("isian kriteria", () => {
  it("membuka dan menyimpan kriteria tanpa mengubah isinya", () => {
    SEMUA.forEach((k) => expect(periksaIsian(dariKriteria(k), k.id).data).toEqual(k));
  });

  it("menunjuk isian yang belum lengkap", () => {
    expect(Object.keys(galatIsian(periksaIsian(dariKriteria(null), "a")))).toEqual(expect.arrayContaining(["kelompok", "teks"]));
    expect(galatIsian(periksaIsian(isi, "a"))["batas.parameter"]).toBe("Pilih datanya");
    expect(galatIsian(periksaIsian({ ...isi, parameter: "lajuNapas", nilai: "banyak" }, "a"))["batas.nilai"]).toBe("Isi dengan angka");
    expect(galatIsian(periksaIsian({ ...isi, parameter: "lajuNapas", banding: "luar", nilai: "30", sampai: "8" }, "a"))["batas.sampai"]).toMatch("lebih besar");
  });

  it("menerima desimal berkoma", () => {
    expect(periksaIsian({ ...isi, parameter: "kalium", nilai: "2,5" }, "a").data?.batas).toEqual({ parameter: "kalium", banding: "<", nilai: 2.5 });
  });

  it("menyesuaikan pembanding saat datanya diganti", () => {
    const luar = { ...isi, parameter: "nadi" as const, banding: "luar", nilai: "40", sampai: "150" };
    expect(pilihParameter(luar, "lajuNapas")).toMatchObject({ banding: "luar", nilai: "40" });
    const alat = pilihParameter(luar, "ventilator");
    expect(periksaIsian(alat, "a").data?.batas).toEqual({ parameter: "ventilator", banding: "ada" });
    expect(pilihParameter(alat, "gcs").banding).toBe("<");
  });
});
