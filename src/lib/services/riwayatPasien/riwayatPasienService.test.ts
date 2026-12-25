import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/riwayatPasien/riwayatPasienDal", () => ({}));
vi.mock("@/lib/services/kunjunganService", () => ({ kunjunganService: {} }));
vi.mock("@/lib/services/actorName", () => ({
  namaTampilPegawai: (p: { gelarDepan: string; namaLengkap: string }) => `${p.gelarDepan} ${p.namaLengkap}`,
}));

import type { Actor } from "@/lib/auth/actor";
import { makeRiwayatPasienService } from "./riwayatPasienService";

const ACTOR = { userId: "u-1" } as Actor;
const dal = { listNamaDokter: vi.fn(), listNamaRuangan: vi.fn() };
const kunjungan = { getWorklist: vi.fn() };
const service = makeRiwayatPasienService({ dal: dal as never, kunjungan });

beforeEach(() => {
  vi.resetAllMocks();
  dal.listNamaDokter.mockResolvedValue([{ id: "d-1", pegawai: { gelarDepan: "dr.", namaLengkap: "Rina", gelarBelakang: null } }]);
  dal.listNamaRuangan.mockResolvedValue([{ id: "r-1", nama: "Bedah" }]);
});

describe("riwayat pasien", () => {
  it("membawa nama dokter dan ruangan, dicari sekali untuk seluruh daftar", async () => {
    kunjungan.getWorklist.mockResolvedValue({
      items: [
        { id: "k-1", dpjpId: "d-1", ruanganId: "r-1" },
        { id: "k-2", dpjpId: "d-1", ruanganId: null },
        { id: "k-3", dpjpId: "d-9", ruanganId: "r-9" },
      ],
      cursor: null,
    });
    const riwayat = await service.list("p-1", ACTOR);
    expect(riwayat.map((k) => [k.id, k.dpjpNama, k.ruanganNama])).toEqual([
      ["k-1", "dr. Rina", "Bedah"],
      ["k-2", "dr. Rina", null],
      ["k-3", null, null],
    ]);
    expect(dal.listNamaDokter.mock.calls).toEqual([[["d-1", "d-9"]]]);
    expect(dal.listNamaRuangan.mock.calls).toEqual([[["r-1", "r-9"]]]);
  });

  it("memakai batas unit petugas yang sama dengan daftar kunjungan", async () => {
    kunjungan.getWorklist.mockResolvedValue({ items: [], cursor: null });
    await expect(service.list("p-1", ACTOR)).resolves.toEqual([]);
    expect(kunjungan.getWorklist).toHaveBeenCalledWith({ patientId: "p-1", limit: 50 }, ACTOR);
  });
});
