import { describe, expect, it } from "vitest";
import { kelompokkanKolom, sembunyikan, tampilkanHanya } from "./kolomRuangan";

const kolom = (kode: string, unitId: string, unitNama: string) => ({ id: kode, kode, nama: `Ruang ${kode}`, category: "Klinis" as const, unitId, unitNama });
const MELATI = kolom("MLT", "ri", "Pelayanan Medik › Rawat Inap");
const VIP = kolom("VIP", "ri", "Pelayanan Medik › Rawat Inap");
const BEDAH = kolom("BDH", "igd", "Pelayanan Medik › Gawat Darurat");
const KOLOM = [MELATI, BEDAH, VIP];

describe("kelompok kolom", () => {
  it("mengelompokkan per unit dengan nama pendek dan jalur lengkap", () => {
    expect(kelompokkanKolom(KOLOM)).toEqual([
      { unitId: "igd", nama: "Gawat Darurat", jalur: "Pelayanan Medik › Gawat Darurat", isi: [BEDAH] },
      { unitId: "ri", nama: "Rawat Inap", jalur: "Pelayanan Medik › Rawat Inap", isi: [MELATI, VIP] },
    ]);
  });

  it("mencari ke nama ruangan, kode, dan unit", () => {
    expect(kelompokkanKolom(KOLOM, " mlt ").flatMap((k) => k.isi)).toEqual([MELATI]);
    expect(kelompokkanKolom(KOLOM, "darurat").flatMap((k) => k.isi)).toEqual([BEDAH]);
    expect(kelompokkanKolom(KOLOM, "zzz")).toEqual([]);
  });
});

describe("kolom tersembunyi", () => {
  it("menyembunyikan, menampilkan, dan menyisakan yang dipilih tanpa mengubah asalnya", () => {
    const asal = new Set(["MLT"]);
    expect(sembunyikan(asal, ["VIP"], true)).toEqual(new Set(["MLT", "VIP"]));
    expect(sembunyikan(asal, ["MLT"], false)).toEqual(new Set());
    expect(tampilkanHanya(KOLOM, ["BDH"])).toEqual(new Set(["MLT", "VIP"]));
    expect(asal).toEqual(new Set(["MLT"]));
  });
});
