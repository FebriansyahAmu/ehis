import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { CatatImplementasiInput } from "@/lib/schemas/keperawatan/implementasi";

const dal = vi.hoisted(() => ({ createMany: vi.fn(), findById: vi.fn(), listByKunjungan: vi.fn() }));

vi.mock("@/lib/dal/keperawatan/implementasiDal", () => dal);
vi.mock("@/lib/dal/keperawatan/asuhanKeperawatanDal", () => ({ findById: async (id: string) => ({ id, kunjunganId: "k1", deletedAt: null }) }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: async () => ({ id: "k1", dilayaniAt: new Date(0), waktuKunjungan: new Date(0) }) }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Rina" }));

import { implementasiService } from "./implementasiService";

const rina = { userId: "u1", pegawaiId: "p1" } as unknown as Actor;
const ID = "7f1f2c38-6f0e-4b43-9a57-0a3e3f6f1d11";
const tindakan = (nama: string) => ({ kategori: "Observasi", tindakan: nama, status: "Dilakukan", respon: "Tenang" });
const sesi = CatatImplementasiInput.parse({ asuhanId: ID, items: [tindakan("Monitor nyeri"), tindakan("Monitor tekanan darah")] });

beforeEach(() => {
  vi.clearAllMocks();
  dal.listByKunjungan.mockResolvedValue([]);
});

describe("mencatat satu sesi implementasi", () => {
  it("id permintaan menjadi id sesi dan id tindakan pertamanya", async () => {
    await implementasiService.catat("k1", sesi, rina, ID);
    const baris = dal.createMany.mock.calls[0][0] as { id: string; sesiId: string }[];
    expect(baris.map((b) => b.sesiId)).toEqual([ID, ID]);
    expect(baris[0].id).toBe(ID);
    expect(baris[1].id).not.toBe(ID);
  });

  it("permintaan yang dikirim ulang tidak mencatat sesi kedua", async () => {
    dal.createMany.mockRejectedValue(Object.assign(new Error("unik"), { code: "P2002" }));
    dal.findById.mockResolvedValue({ id: ID, kunjunganId: "k1", authorUserId: "u1", deletedAt: null });
    await expect(implementasiService.catat("k1", sesi, rina, ID)).resolves.toEqual([]);
  });

  it.each([
    ["milik perawat lain", { authorUserId: "u2", deletedAt: null }],
    ["yang sudah dihapus", { authorUserId: "u1", deletedAt: new Date() }],
  ])("sesi %s tidak dianggap sudah tersimpan", async (_, lama) => {
    dal.createMany.mockRejectedValue(Object.assign(new Error("unik"), { code: "P2002" }));
    dal.findById.mockResolvedValue({ id: ID, kunjunganId: "k1", ...lama });
    await expect(implementasiService.catat("k1", sesi, rina, ID)).rejects.toThrow("unik");
  });
});
