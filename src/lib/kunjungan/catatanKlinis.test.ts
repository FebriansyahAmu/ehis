import { describe, expect, it } from "vitest";
import { jumlahkanCatatan, KATEGORI_CATATAN, totalCatatan } from "./catatanKlinis";

describe("jumlah catatan klinis", () => {
  it("menjumlahkan beberapa tabel dalam satu kategori", () => {
    const jumlah = jumlahkanCatatan([
      { kategori: "asesmen", jumlah: 1 },
      { kategori: "asesmen", jumlah: 2 },
      { kategori: "resep", jumlah: 1 },
    ]);
    expect(jumlah).toMatchObject({ asesmen: 3, resep: 1, diagnosa: 0 });
    expect(totalCatatan(jumlah)).toBe(4);
  });

  it("tanpa catatan semua kategori nol", () => {
    const jumlah = jumlahkanCatatan([]);
    expect(Object.keys(jumlah)).toEqual([...KATEGORI_CATATAN]);
    expect(totalCatatan(jumlah)).toBe(0);
  });
});
