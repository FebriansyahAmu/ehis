import { describe, expect, it } from "vitest";
import { pasangOrder, tambahBaru, type IsianPemeriksaan } from "./isianOrder";

type Isian = IsianPemeriksaan<{ id: string; jumlah?: number }>;

const kosong: Isian = { items: [], catatan: "", prioritas: "Rutin" };

describe("isian order di atas data dasarnya", () => {
  it("melanjutkan draf memulihkan semua baris", () => {
    const isian: Isian = { items: [{ id: "a" }, { id: "b" }], catatan: "puasa", prioritas: "Cito" };
    expect(pasangOrder({ dasar: kosong, isian }, kosong)).toEqual(isian);
  });

  it("sesudah terkirim hanya baris yang ditambahkan selama pengiriman yang tersisa", () => {
    const terkirim: Isian = { items: [{ id: "a", jumlah: 1 }], catatan: "puasa", prioritas: "Cito" };
    const isian: Isian = { ...terkirim, items: [{ id: "a", jumlah: 3 }, { id: "b" }] };
    expect(pasangOrder({ dasar: terkirim, isian }, kosong)).toEqual({ ...kosong, items: [{ id: "b" }] });
  });
});

describe("baris yang sudah ada", () => {
  it("tidak ditambahkan dua kali dan isinya tidak ditimpa", () => {
    const lama = [{ k: "DR", n: 1 }];
    const baru = [{ k: "DR", n: 2 }, { k: "ELE", n: 3 }, { k: "ELE", n: 4 }];
    expect(tambahBaru(lama, baru, (b) => b.k)).toEqual([{ k: "DR", n: 1 }, { k: "ELE", n: 3 }]);
  });
});
