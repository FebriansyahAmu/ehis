import { beforeEach, describe, expect, it, vi } from "vitest";

const TX = { nama: "tx" };
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn(TX) }));
vi.mock("@/lib/dal/master/layananUnit/matriksDal", () => ({}));

import type * as matriksDal from "@/lib/dal/master/layananUnit/matriksDal";
import { MAKS_SEL, PerubahanLayananInput } from "@/lib/schemas/master/layananUnit/matriks";
import { makeMatriksLayananService } from "./matriksLayananService";

const dal = {
  listUnit: vi.fn(),
  listRuangan: vi.fn(),
  listTindakan: vi.fn(),
  listLab: vi.fn(),
  listRadiologi: vi.fn(),
  listTipeRuangan: vi.fn(),
  hitungBaris: vi.fn(),
  tambahTautan: vi.fn(),
  hapusTautan: vi.fn(),
};
const service = makeMatriksLayananService({ dal: dal as unknown as typeof matriksDal });

const ruang = (id: string, locationType: string) => ({ id, kode: id, nama: `Ruang ${id}`, locationType, organizationId: "u" });
const IGD = ruang("igd", "IGD");
const LAB = ruang("lab", "Laboratorium");
const DEPO = ruang("depo", "Farmasi");

beforeEach(() => {
  vi.resetAllMocks();
  dal.listUnit.mockResolvedValue([{ id: "u", nama: "Unit", parentId: null, isRoot: false }]);
  dal.listRuangan.mockResolvedValue([IGD, LAB, DEPO]);
  dal.listTindakan.mockResolvedValue([]);
  dal.listLab.mockResolvedValue([]);
  dal.listRadiologi.mockResolvedValue([]);
  dal.listTipeRuangan.mockImplementation(async (ids: string[]) => [IGD, LAB, DEPO].filter((r) => ids.includes(r.id)));
  dal.hitungBaris.mockImplementation(async (_jenis: string, ids: string[]) => ids.length);
  dal.tambahTautan.mockImplementation(async (_jenis: string, tautan: unknown[]) => tautan);
  dal.hapusTautan.mockImplementation(async (_jenis: string, tautan: unknown[]) => tautan);
});

describe("matriks layanan", () => {
  it("menyatukan tiga katalog dan membuang tautan ke ruangan nonaktif", async () => {
    dal.listTindakan.mockResolvedValue([
      { id: "t", kode: "1", nama: "Infus", kategori: "Tindakan_Medis", kompleksitas: "Sedang", layanan: [{ locationId: "igd" }, { locationId: "tutup" }] },
    ]);
    dal.listLab.mockResolvedValue([{ id: "l", kode: "2", nama: "Hb", kategori: "Hematologi", layananUnits: [{ locationId: "lab" }] }]);
    const { baris } = await service.muat();
    expect(baris).toEqual([
      { id: "t", jenis: "tindakan", kode: "1", nama: "Infus", kategori: "Tindakan_Medis", keterangan: "Sedang", ruanganIds: ["igd"] },
      { id: "l", jenis: "lab", kode: "2", nama: "Hb", kategori: "Laboratorium", keterangan: "Hematologi", ruanganIds: ["lab"] },
    ]);
  });

  it("menyembunyikan depo, kecuali terlanjur ditautkan", async () => {
    await expect(service.muat()).resolves.toMatchObject({ ruangan: [{ id: "igd" }, { id: "lab" }] });
    dal.listRadiologi.mockResolvedValue([{ id: "r", kode: "3", nama: "Foto", modalitas: "XR", layananUnits: [{ locationId: "depo" }] }]);
    const { ruangan } = await service.muat();
    expect(ruangan.map((r) => r.id)).toEqual(["depo", "igd", "lab"]);
  });
});

describe("ubah tautan", () => {
  it("menulis per jenis di satu transaksi", async () => {
    const hasil = await service.ubah({
      boleh: true,
      baris: [
        { jenis: "lab", id: "l1", ruanganIds: ["lab"] },
        { jenis: "tindakan", id: "t1", ruanganIds: ["igd", "lab"] },
        { jenis: "lab", id: "l2", ruanganIds: ["lab"] },
      ],
    });
    expect(hasil.baris).toEqual([
      { jenis: "tindakan", id: "t1", ruanganIds: ["igd", "lab"] },
      { jenis: "lab", id: "l1", ruanganIds: ["lab"] },
      { jenis: "lab", id: "l2", ruanganIds: ["lab"] },
    ]);
    expect(dal.tambahTautan.mock.calls).toEqual([
      ["tindakan", [{ barisId: "t1", ruanganId: "igd" }, { barisId: "t1", ruanganId: "lab" }], TX],
      ["lab", [{ barisId: "l1", ruanganId: "lab" }, { barisId: "l2", ruanganId: "lab" }], TX],
    ]);
    expect(dal.hapusTautan).not.toHaveBeenCalled();
  });

  it("hanya melaporkan tautan yang benar-benar berubah", async () => {
    dal.tambahTautan.mockResolvedValue([{ barisId: "t1", ruanganId: "lab" }]);
    const hasil = await service.ubah({ boleh: true, baris: [{ jenis: "tindakan", id: "t1", ruanganIds: ["igd", "lab"] }] });
    expect(hasil.baris).toEqual([{ jenis: "tindakan", id: "t1", ruanganIds: ["lab"] }]);
  });

  it("menolak lab di luar laboratorium dan ruangan penyimpanan", async () => {
    await expect(service.ubah({ boleh: true, baris: [{ jenis: "lab", id: "l", ruanganIds: ["igd"] }] })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(service.ubah({ boleh: true, baris: [{ jenis: "tindakan", id: "t", ruanganIds: ["depo"] }] })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(dal.tambahTautan).not.toHaveBeenCalled();
  });

  it("menolak layanan atau ruangan yang tidak ada atau nonaktif", async () => {
    await expect(service.ubah({ boleh: true, baris: [{ jenis: "tindakan", id: "t", ruanganIds: ["tutup"] }] })).rejects.toMatchObject({ code: "NOT_FOUND" });
    dal.hitungBaris.mockResolvedValue(0);
    await expect(service.ubah({ boleh: true, baris: [{ jenis: "tindakan", id: "t", ruanganIds: ["igd"] }] })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dal.tambahTautan).not.toHaveBeenCalled();
  });

  it("melepas tautan tanpa syarat, supaya tautan yang keliru selalu bisa dibuang", async () => {
    await expect(service.ubah({ boleh: false, baris: [{ jenis: "lab", id: "l", ruanganIds: ["igd", "tutup"] }] })).resolves.toEqual({ baris: [{ jenis: "lab", id: "l", ruanganIds: ["igd", "tutup"] }] });
    expect(dal.listTipeRuangan).not.toHaveBeenCalled();
    expect(dal.hapusTautan).toHaveBeenCalledWith("lab", [{ barisId: "l", ruanganId: "igd" }, { barisId: "l", ruanganId: "tutup" }], TX);
  });
});

describe("batas permintaan", () => {
  const ID = "0193a5b0-0000-7000-8000-000000000001";
  const isi = (jumlah: number, ruanganIds = [ID]) => ({ boleh: true, baris: Array.from({ length: jumlah }, () => ({ jenis: "lab", id: ID, ruanganIds })) });

  it("membatasi jumlah tautan, bukan hanya jumlah baris", () => {
    expect(PerubahanLayananInput.safeParse(isi(1)).success).toBe(true);
    expect(PerubahanLayananInput.safeParse(isi(0)).success).toBe(false);
    expect(PerubahanLayananInput.safeParse(isi(MAKS_SEL / 2 + 1, [ID, ID])).success).toBe(false);
    expect(PerubahanLayananInput.safeParse({ ...isi(1), baris: [{ jenis: "obat", id: ID, ruanganIds: [ID] }] }).success).toBe(false);
  });
});
