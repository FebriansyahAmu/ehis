import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ menyimpanStok: vi.fn(), ruanganDitempati: vi.fn(async () => false), bedDipakai: vi.fn(async () => []) }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/inventory/stockDal", () => ({ menyimpanStok: palsu.menyimpanStok }));
vi.mock("@/lib/dal/ruanganDal", () => ({}));
vi.mock("@/lib/dal/bedAllocationDal", () => palsu);

import type { Actor } from "@/lib/auth/actor";
import type * as asliDal from "@/lib/dal/ruanganDal";
import type { UpdateRuanganInput } from "@/lib/schemas/ruangan";
import { makeRuanganService } from "./ruanganService";

const TROLI = { id: "t-1", nama: "Troli Melati", kode: "R1", locationType: "Troli_Emergensi", active: true, version: 1, kapasitas: 1, beds: [] as object[] };
const dal = { findLocation: vi.fn(), countBedsOfLocation: vi.fn(async () => 0), softDeleteLocation: vi.fn(), updateLocationWithVersion: vi.fn() };
const layanan = makeRuanganService({ dal: dal as unknown as typeof asliDal });
const ubah = (ubahan: Partial<UpdateRuanganInput>) => layanan.updateRuangan("t-1", { expectedVersion: 1, ...ubahan } as UpdateRuanganInput, {} as Actor);

beforeEach(() => {
  dal.findLocation.mockResolvedValue(TROLI);
  dal.softDeleteLocation.mockResolvedValue(1);
  dal.updateLocationWithVersion.mockResolvedValue(1);
  palsu.menyimpanStok.mockResolvedValue(true);
});

describe("tempat yang masih menyimpan stok", () => {
  it("tidak bisa dihapus, dinonaktifkan, atau diubah menjadi ruangan biasa", async () => {
    await expect(layanan.deleteRuangan("t-1", 1, {} as Actor)).rejects.toThrow("masih menyimpan stok");
    await expect(ubah({ active: false })).rejects.toThrow("masih menyimpan stok");
    await expect(ubah({ locationType: "Rawat_Inap" })).rejects.toThrow("masih menyimpan stok");
    await expect(ubah({ nama: "Troli Melati 2" })).resolves.toBeDefined();
    await expect(ubah({ locationType: "Stok_Ruangan" })).resolves.toBeDefined();
  });

  it("bisa dihapus sesudah stoknya kosong", async () => {
    palsu.menyimpanStok.mockResolvedValue(false);
    await expect(layanan.deleteRuangan("t-1", 1, {} as Actor)).resolves.toBeUndefined();
  });

  it("ruangan yang punya bed tidak bisa menjadi troli", async () => {
    dal.findLocation.mockResolvedValue({ ...TROLI, locationType: "Rawat_Inap", kapasitas: 1, beds: [{ id: "b-1", nama: "A1", kode: "A1", status: "active" }] });
    await expect(ubah({ locationType: "Troli_Emergensi" })).rejects.toThrow("tidak punya bed");
  });
});
