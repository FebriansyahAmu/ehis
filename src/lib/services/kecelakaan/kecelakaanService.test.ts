import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { UpsertKecelakaanInput } from "@/lib/schemas/kecelakaan/kecelakaan";

const dal = vi.hoisted(() => ({ findByKunjungan: vi.fn(), buat: vi.fn(), perbarui: vi.fn() }));
const kunjungan = vi.hoisted(() => ({ status: "InService" }));

vi.mock("@/lib/dal/kecelakaan/kecelakaanDal", () => dal);
vi.mock("@/lib/dal/bpjsDal", () => ({}));
vi.mock("@/lib/services/clinicalScope", () => ({ loadKunjunganInScope: async () => kunjungan }));

import { kecelakaanService } from "./kecelakaanService";

const loket = {} as Actor;
const isian = (expectedVersion: number | null) => UpsertKecelakaanInput.parse({ jenis: "kll", lokasi: "Jl. Merdeka", expectedVersion });
const baris = (data: object, version = 0) => ({ kendaraan: [], updatedAt: new Date(), ...data, version });

beforeEach(() => {
  vi.clearAllMocks();
  kunjungan.status = "InService";
  dal.buat.mockImplementation(async (_, data) => baris(data));
  dal.perbarui.mockImplementation(async (_, version, data) => baris(data, version + 1));
});

describe("menyimpan data kecelakaan", () => {
  it("data pertama dibuat, data lama diperbarui menurut versinya", async () => {
    expect(await kecelakaanService.upsert("k1", isian(null), loket)).toMatchObject({ lokasi: "Jl. Merdeka", version: 0 });
    expect(await kecelakaanService.upsert("k1", isian(2), loket)).toMatchObject({ version: 3 });
    expect(dal.perbarui).toHaveBeenCalledWith("k1", 2, expect.objectContaining({ lokasi: "Jl. Merdeka" }));
  });

  it("tidak menimpa data yang lebih dulu disimpan petugas lain", async () => {
    dal.buat.mockResolvedValue(null);
    dal.perbarui.mockResolvedValue(null);
    await expect(kecelakaanService.upsert("k1", isian(null), loket)).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
    await expect(kecelakaanService.upsert("k1", isian(1), loket)).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
  });

  it("kunjungan yang dibatalkan tidak bisa diubah", async () => {
    kunjungan.status = "Cancelled";
    await expect(kecelakaanService.upsert("k1", isian(null), loket)).rejects.toMatchObject({ code: "VALIDATION" });
    expect(dal.buat).not.toHaveBeenCalled();
  });

  it("versi wajib dikirim", () => {
    expect(UpsertKecelakaanInput.safeParse({ jenis: "kll" }).success).toBe(false);
  });
});
