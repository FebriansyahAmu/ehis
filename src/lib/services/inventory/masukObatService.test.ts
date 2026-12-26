import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/inventory/stockDal", () => ({}));
vi.mock("./movementService", () => ({ movementService: {} }));

import { bagiKembali, type BatchKembali } from "./masukObatService";

const batch = (batchNo: string, jumlah: number): BatchKembali => ({ batchNo, kedaluwarsa: new Date("2027-06-30"), jumlah });
const ringkas = (bagian: BatchKembali[]) => bagian.map((b) => `${b.batchNo}:${b.jumlah}`);

describe("bagiKembali", () => {
  const asal = [batch("A", 5), batch("B", 3)];

  it("mengembalikan batch yang terakhir diserahkan lebih dulu", () => {
    expect(ringkas(bagiKembali(asal, 2))).toEqual(["B:2"]);
    expect(ringkas(bagiKembali(asal, 6))).toEqual(["B:3", "A:3"]);
  });

  it("tidak mengisi satu batch melebihi yang diserahkan saat dikembalikan bertahap", () => {
    expect(ringkas(bagiKembali(asal, 2, 2))).toEqual(["B:1", "A:1"]);
    expect(ringkas(bagiKembali(asal, 4, 4))).toEqual(["A:4"]);
  });

  it("memakai batch umum bila batch asalnya tidak tercatat", () => {
    expect(ringkas(bagiKembali([], 4))).toEqual(["UMUM:4"]);
    expect(ringkas(bagiKembali([batch("A", 1)], 3))).toEqual(["A:1", "UMUM:2"]);
  });
});
