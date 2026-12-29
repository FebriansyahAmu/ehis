import { beforeEach, describe, expect, it, vi } from "vitest";

const dal = vi.hoisted(() => ({ listNamaDokter: vi.fn() }));
vi.mock("@/lib/dal/riwayatPasien/riwayatPasienDal", () => dal);
vi.mock("@/lib/dal/pegawaiDal", () => ({}));

import { muatNamaDpjp } from "./namaDpjp";

const rina = { id: "d-1", pegawai: { gelarDepan: "dr.", namaLengkap: "Rina", gelarBelakang: "Sp.PD" } };

describe("muatNamaDpjp", () => {
  beforeEach(() => vi.resetAllMocks());

  it("mencari tiap dokter sekali dan mengosongkan yang tidak dikenal", async () => {
    dal.listNamaDokter.mockResolvedValue([rina]);
    const nama = await muatNamaDpjp(["d-1", null, "d-1", "d-9"]);
    expect(["d-1", null, "d-9"].map(nama)).toEqual(["dr. Rina, Sp.PD", null, null]);
    expect(dal.listNamaDokter.mock.calls).toEqual([[["d-1", "d-9"]]]);
  });

  it("tidak bertanya ke database bila tidak ada dokter", async () => {
    expect((await muatNamaDpjp([null, null]))(null)).toBeNull();
    expect(dal.listNamaDokter).not.toHaveBeenCalled();
  });
});
