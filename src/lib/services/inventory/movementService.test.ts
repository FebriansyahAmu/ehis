import { beforeEach, describe, expect, it, vi } from "vitest";

const dal = vi.hoisted(() => ({
  getBatch: vi.fn(), incBatch: vi.fn(), createBatch: vi.fn(), perbaruiKedaluwarsa: vi.fn(), balanceDelta: vi.fn(), createMovement: vi.fn(),
}));
vi.mock("@/lib/dal/inventory/stockDal", () => dal);

import type { Tx } from "@/lib/db/prisma";
import { movementService } from "./movementService";

const TX = {} as Tx;
const LAMA = new Date("2026-06-30");
const BARU = new Date("2027-06-30");
const terima = (expiryDate: Date | null) => movementService.postMovement(
  { jenis: "IN", itemJenis: "Obat", itemId: "ob-1", toLocationId: "depo", batchNo: "A1", expiryDate, qty: 5 }, { petugas: "Ani" }, TX,
);

beforeEach(() => vi.resetAllMocks());

describe("barang masuk ke batch yang sudah pernah ada", () => {
  it("batch yang sudah habis memakai tanggal kedaluwarsa penerimaan baru", async () => {
    dal.getBatch.mockResolvedValue({ id: "b-1", qtyOnHand: 0, expiryDate: LAMA });
    await terima(BARU);
    expect(dal.perbaruiKedaluwarsa).toHaveBeenCalledWith("b-1", BARU, TX);
    expect(dal.incBatch).toHaveBeenCalledWith("b-1", 5, TX);
  });

  it("batch yang masih berisi, atau penerimaan tanpa tanggal, tidak mengubah tanggalnya", async () => {
    dal.getBatch.mockResolvedValue({ id: "b-1", qtyOnHand: 3, expiryDate: LAMA });
    await terima(BARU);
    dal.getBatch.mockResolvedValue({ id: "b-1", qtyOnHand: 0, expiryDate: LAMA });
    await terima(null);
    expect(dal.perbaruiKedaluwarsa).not.toHaveBeenCalled();
    expect(dal.incBatch).toHaveBeenCalledTimes(2);
  });
});
