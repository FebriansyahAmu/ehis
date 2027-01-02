import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";

vi.mock("@/lib/dal/terapi/terapiDal", () => ({}));
vi.mock("@/lib/dal/bedAllocationDal", () => ({}));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (kerjakan: (tx: object) => unknown) => kerjakan({}) }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Rina" }));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => ({ pastikanDokter: vi.fn() }));

import { makeTerapiService } from "./terapiService";

const dal = {
  kunjunganRingkas: vi.fn(), list: vi.fn(), findById: vi.fn(), create: vi.fn(), akhiri: vi.fn(), naikkanVersi: vi.fn(), softDelete: vi.fn(), createCatatan: vi.fn(), softDeleteCatatan: vi.fn(),
};
const listAsalIgd = vi.fn();
const layanan = makeTerapiService({ dal: dal as never, rawat: { listAsalIgd } });
const PERAWAT = { userId: "u", pegawaiId: "p", roles: ["Perawat"], isSuperuser: false } as unknown as Actor;
const jam = (n: number) => new Date(Date.now() - n * 3_600_000);
const catatan = (id: string, jenis: string, kunjunganId: string, lalu: number) => ({ id, jenis, kunjunganId, waktu: jam(lalu), data: {}, catatan: null, oleh: "Ns. Rina", byUserId: "u" });
const infus = (kunjunganId: string, isi: object = {}) => ({
  id: `t-${kunjunganId}`, kunjunganId, jenis: "Cairan", instruksi: {}, indikasi: "Rumatan", sumber: "Langsung", dokterInstruksi: "dr. Budi", instruksiAt: jam(10), ditulisOleh: "dr. Budi",
  ditulisByUserId: "u", status: "Aktif", berakhirAt: null, berakhirOleh: null, alasanBerakhir: null, version: 1, catatan: [catatan("c1", "Mulai", kunjunganId, 9)], ...isi,
});

beforeEach(() => {
  Object.values(dal).forEach((f) => f.mockReset());
  dal.kunjunganRingkas.mockResolvedValue({ id: "ri", status: "InService", waktuKunjungan: jam(5) });
  dal.naikkanVersi.mockResolvedValue(1);
  dal.akhiri.mockResolvedValue(1);
  listAsalIgd.mockReset().mockResolvedValue([{ ranapId: "ri", igd: { id: "igd" } }]);
});

describe("terapi yang dimulai di IGD", () => {
  it("tampil di rekam medis rawat inapnya dan tidak bisa dihapus dari sana", async () => {
    dal.list.mockResolvedValue([infus("igd"), infus("ri")]);
    const { items } = await layanan.state("ri", PERAWAT);
    expect(dal.list).toHaveBeenCalledWith(["igd", "ri"]);
    expect(items.map(({ dariIgd, milikSaya, catatan: [c] }) => [dariIgd, milikSaya, c.milikSaya])).toEqual([[true, false, false], [false, true, true]]);
  });

  it("bisa dilepas dari rawat inap, dan catatannya milik kunjungan rawat inap", async () => {
    dal.findById.mockResolvedValue(infus("igd"));
    await layanan.catat("ri", "t-igd", { jenis: "Lepas", data: { alasan: "Program_Selesai" }, expectedVersion: 1 } as never, PERAWAT);
    expect(dal.createCatatan).toHaveBeenCalledWith(expect.objectContaining({ terapiId: "t-igd", kunjunganId: "ri", jenis: "Lepas" }), {});
  });

  it("menolak menghapus instruksi dan catatan yang ditulis di IGD", async () => {
    dal.findById.mockResolvedValue(infus("igd"));
    await expect(layanan.hapus("ri", "t-igd", { alasan: "Salah" }, PERAWAT)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(layanan.hapusCatatan("ri", "t-igd", "c1", { alasan: "Salah" }, PERAWAT)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dal.softDeleteCatatan).not.toHaveBeenCalled();
  });

  it("hanya catatan terakhir yang bisa dihapus", async () => {
    dal.findById.mockResolvedValue(infus("ri", { catatan: [catatan("c1", "Mulai", "ri", 9), catatan("c2", "Observasi", "ri", 2)] }));
    await expect(layanan.hapusCatatan("ri", "t-ri", "c1", { alasan: "Salah" }, PERAWAT)).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    await layanan.hapusCatatan("ri", "t-ri", "c2", { alasan: "Salah" }, PERAWAT);
    expect(dal.softDeleteCatatan).toHaveBeenCalledWith("c2", expect.anything(), {});
  });

  it("menolak terapi pasien lain", async () => {
    dal.findById.mockResolvedValue(infus("lain"));
    await expect(layanan.akhiri("ri", "t-lain", { status: "Selesai", expectedVersion: 1 } as never, PERAWAT)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
