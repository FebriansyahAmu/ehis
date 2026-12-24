import { describe, expect, it } from "vitest";
import { jumlahkanCatatan, KATEGORI_CATATAN } from "./catatanKlinis";

describe("jumlah catatan klinis", () => {
  it("menjumlahkan beberapa tabel dalam satu kategori", () => {
    const jumlah = jumlahkanCatatan([
      { kategori: "asesmen", jumlah: 1 },
      { kategori: "asesmen", jumlah: 2 },
      { kategori: "resep", jumlah: 1 },
    ]);
    expect(jumlah).toMatchObject({ asesmen: 3, resep: 1, diagnosa: 0 });
  });

  it("tanpa catatan semua kategori nol", () => {
    const jumlah = jumlahkanCatatan([]);
    expect(Object.keys(jumlah)).toEqual([...KATEGORI_CATATAN]);
    expect(Object.values(jumlah).every((n) => n === 0)).toBe(true);
  });
});
