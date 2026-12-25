import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { PemeriksaanFisikInput } from "@/lib/schemas/pemeriksaan/pemeriksaanFisik";

const dal = vi.hoisted(() => ({ create: vi.fn(), findById: vi.fn() }));

vi.mock("@/lib/dal/pemeriksaan/pemeriksaanFisikDal", () => dal);
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: async () => ({ id: "k1" }) }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Rina" }));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => ({
  pastikanDokter: async (pegawaiId: string) => ({ pegawaiId, nama: "dr. Budi" }),
}));

import { makePemeriksaanFisikService } from "./pemeriksaanFisikService";

const service = makePemeriksaanFisikService();
const rina = { userId: "u1", pegawaiId: "p1" } as unknown as Actor;
const ID = "7f1f2c38-6f0e-4b43-9a57-0a3e3f6f1d11";
const baris = (data: object) => ({ kunjungan: { unit: "IGD", noKunjungan: "IGD-1" }, createdAt: new Date(), ...data });
const isian = {
  dokterPemeriksaId: ID, ku: "Baik", kesadaran: "Composmentis", gizi: "Baik",
  sistem: { kepala: { status: "normal", teks: "Normosefal", temuan: [] } },
};
const masukan = PemeriksaanFisikInput.parse(isian);

beforeEach(() => {
  vi.clearAllMocks();
  dal.create.mockImplementation(async (data) => baris(data));
});

describe("menyimpan pemeriksaan fisik", () => {
  it("nama dokter pemeriksa diambil dari data pegawai", async () => {
    expect((await service.add("k1", masukan, rina)).dokter).toBe("dr. Budi");
    expect(dal.create).toHaveBeenCalledWith(expect.objectContaining({ dokterPegawaiId: ID, dokterPemeriksa: "dr. Budi" }));
  });

  it("ditolak bila dokter pemeriksanya belum dipilih", () => {
    expect(PemeriksaanFisikInput.safeParse({ ...isian, dokterPemeriksaId: undefined }).success).toBe(false);
  });

  it("permintaan yang dikirim ulang tidak membuat pemeriksaan kedua", async () => {
    dal.create.mockRejectedValue(Object.assign(new Error("unik"), { code: "P2002" }));
    dal.findById.mockResolvedValue(baris({ id: ID, kunjunganId: "k1", authorUserId: "u1", waktuPemeriksaan: new Date(), temuanAbnormal: [], temuanLain: [] }));
    expect((await service.add("k1", masukan, rina, ID)).id).toBe(ID);
    dal.findById.mockResolvedValue(baris({ id: ID, kunjunganId: "k2", authorUserId: "u1" }));
    await expect(service.add("k1", masukan, rina, ID)).rejects.toThrow("unik");
  });
});
