import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";

vi.mock("@/lib/dal/ventilasi/ventilasiDal", () => ({}));
vi.mock("@/lib/dal/bedAllocationDal", () => ({}));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({}));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Rina" }));

import { makeVentilasiService } from "./ventilasiService";

const dal = { kunjunganRingkas: vi.fn(), list: vi.fn(), findById: vi.fn(), selesai: vi.fn(), koreksi: vi.fn(), softDelete: vi.fn(), create: vi.fn() };
const listAsalIgd = vi.fn();
const layanan = makeVentilasiService({ dal: dal as never, rawat: { listAsalIgd } });
const PERAWAT = { userId: "u", pegawaiId: "p" } as unknown as Actor;
const jam = (n: number) => new Date(Date.now() - n * 3_600_000);
const dinding = (n: number) => jam(n).toISOString();
const catatan = (kunjunganId: string, isi: object = {}) => ({
  id: "v1", kunjunganId, jenis: "Invasif", jalanNapas: "ETT", mulaiAt: jam(60), selesaiAt: null, caraSelesai: null, catatan: null, mulaiOleh: "Ns. Sari", selesaiOleh: null,
  koreksiAt: null, koreksiOleh: null, koreksiAlasan: null, deletedAt: null, version: 0, ...isi,
});

beforeEach(() => {
  vi.resetAllMocks();
  dal.kunjunganRingkas.mockImplementation(async (id: string) => ({ id, status: "InService", waktuKunjungan: id === "igd" ? jam(61) : jam(5), selesaiAt: null }));
  listAsalIgd.mockResolvedValue([{ ranapId: "ri", igd: { id: "igd" } }]);
  dal.list.mockResolvedValue([catatan("igd")]);
  dal.findById.mockResolvedValue(catatan("igd"));
  dal.selesai.mockResolvedValue(1);
});

describe("ventilator pasien yang diadmisi dari IGD", () => {
  it("yang masih berjalan sejak di IGD terlihat dan bisa dicatat selesai di rawat inap", async () => {
    const { items } = await layanan.state("ri", PERAWAT);
    expect(dal.list).toHaveBeenCalledWith(["igd", "ri"]);
    expect(items).toMatchObject([{ id: "v1", dariIgd: true }]);
    await layanan.selesai("ri", "v1", { selesai: dinding(1), caraSelesai: "Weaning" }, PERAWAT);
    expect(dal.selesai).toHaveBeenCalledWith("v1", 0, expect.objectContaining({ caraSelesai: "Weaning", selesaiOleh: "Ns. Rina" }));
  });

  it("pemakaian baru ditolak selama yang dari IGD belum selesai", async () => {
    await expect(layanan.mulai("ri", { mulai: dinding(2), jenis: "Invasif", jalanNapas: "ETT" }, PERAWAT)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(dal.create).not.toHaveBeenCalled();
  });

  it("catatan IGD tidak bisa dikoreksi atau dihapus dari rawat inap", async () => {
    const koreksi = { expectedVersion: 0, mulai: dinding(3), selesai: null, jenis: "Invasif", jalanNapas: "ETT", caraSelesai: null, alasan: "Salah jam" } as never;
    await expect(layanan.koreksi("ri", "v1", koreksi, PERAWAT)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(layanan.hapus("ri", "v1", { alasan: "Salah pasien" }, PERAWAT)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("catatan kunjungan lain tetap tertutup", async () => {
    dal.findById.mockResolvedValue(catatan("lain"));
    await expect(layanan.selesai("ri", "v1", { selesai: dinding(1), caraSelesai: "Weaning" }, PERAWAT)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
