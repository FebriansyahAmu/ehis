import { describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ gerak: vi.fn(), keluar: vi.fn() }));
vi.mock("@/lib/dal/inventory/stockDal", () => ({ listKeluarByRefNo: palsu.keluar }));
vi.mock("./keluarObatService", () => ({ idTempat: vi.fn() }));
vi.mock("./movementService", () => ({ movementService: { postMovement: palsu.gerak } }));

import type { Tx } from "@/lib/db/prisma";
import { bagiKembali, balikkanKeluar, type BatchKembali } from "./masukObatService";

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

describe("balikkanKeluar", () => {
  it("mengembalikan batch yang sama ke tempat asalnya", async () => {
    palsu.keluar.mockResolvedValue([
      { itemJenis: "Obat", itemId: "o-1", fromLocationId: "troli", batch: { batchNo: "ADR-1", expiryDate: null }, qty: 2 },
      { itemJenis: "Obat", itemId: "o-1", fromLocationId: null, batch: null, qty: 1 },
    ]);
    await balikkanKeluar({ refType: "MAR", refNo: "m-0" }, { refType: "MAR_KOREKSI", refId: "r-1", petugas: "Ns. Rina", actorId: "u-1" }, {} as Tx);
    expect(palsu.keluar).toHaveBeenCalledWith("MAR", "m-0", {});
    expect(palsu.gerak).toHaveBeenCalledOnce();
    expect(palsu.gerak.mock.calls[0]).toMatchObject([{ jenis: "IN", toLocationId: "troli", batchNo: "ADR-1", qty: 2 }, { refType: "MAR_KOREKSI" }, {}]);
  });
});
