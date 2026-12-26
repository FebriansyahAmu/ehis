import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ batch: vi.fn() }));
vi.mock("@/lib/dal/inventory/stockDal", () => ({ listBatchBarang: palsu.batch }));

import type { Tx } from "@/lib/db/prisma";
import { pastikanBerlaku } from "./stokBerlaku";

const isi = (batchNo: string, qtyOnHand: number, kedaluwarsa: string | null) =>
  ({ itemJenis: "Obat", itemId: "ob-1", batchNo, qtyOnHand, expiryDate: kedaluwarsa ? new Date(kedaluwarsa) : null });
const periksa = (qty: number, batchNo?: string) => pastikanBerlaku("depo", [{ itemJenis: "Obat", itemId: "ob-1", batchNo, qty }], {} as Tx);

beforeEach(() => {
  palsu.batch.mockResolvedValue([isi("LAMA-1", 8, "2020-01-31"), isi("BARU-1", 1, "2099-01-31"), isi("UMUM", 1, null)]);
});

describe("draf pemindahan stok", () => {
  it("hanya menghitung yang belum kedaluwarsa bila batchnya tidak dipilih", async () => {
    await expect(periksa(2)).resolves.toBeUndefined();
    await expect(periksa(10)).rejects.toThrow("belum kedaluwarsa di lokasi sumber tinggal 2");
  });

  it("batch kedaluwarsa bisa dipindahkan bila disebut, sebatas isinya", async () => {
    await expect(periksa(8, "LAMA-1")).resolves.toBeUndefined();
    await expect(periksa(9, "LAMA-1")).rejects.toThrow("Batch LAMA-1 di lokasi sumber tinggal 8");
  });
});
