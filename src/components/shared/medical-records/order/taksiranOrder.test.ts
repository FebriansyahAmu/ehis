import { describe, expect, it } from "vitest";
import { taksirOrder } from "./taksiranOrder";

const KATALOG = [{ id: "a", harga: 10_000 }, { id: "b", harga: null }];

const taksir = (items: { id: string; kode?: string; jumlah?: number }[], katalog = KATALOG) => taksirOrder(items, katalog, (b) => b.kode);

describe("taksiran biaya order", () => {
  it("memakai harga katalog terkini dikali jumlahnya", () => {
    expect(taksir([{ id: "1", kode: "a", jumlah: 3 }, { id: "2", kode: "a" }])).toMatchObject({ total: 40_000, belumBertarif: 0 });
  });

  it("barang tanpa tarif atau di luar katalog dihitung belum bertarif", () => {
    const manual = { id: "3" };
    const taksiran = taksir([{ id: "1", kode: "b" }, { id: "2", kode: "lain" }, manual]);
    expect(taksiran).toMatchObject({ total: 0, belumBertarif: 3 });
    expect(taksiran.harga(manual)).toBeNull();
  });

  it("tidak menyebut belum bertarif selama katalog belum dimuat", () => {
    expect(taksir([{ id: "1", kode: "a" }], []).belumBertarif).toBe(0);
  });
});
