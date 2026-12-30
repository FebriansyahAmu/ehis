import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/inventory/stockDal", () => ({ menyimpanStok: vi.fn() }));
vi.mock("@/lib/dal/ruanganDal", () => ({}));

import type { Actor } from "@/lib/auth/actor";
import type * as asliDal from "@/lib/dal/ruanganDal";
import type { CreateUnitInput, UpdateUnitInput } from "@/lib/schemas/ruangan";
import { makeRuanganService } from "./ruanganService";

const ALAMAT_RS = {
  alamat: "Jl. Trans Sulawesi No. 1", rtRw: "001/002", kodePos: "95781",
  provinsiKode: null, provinsiNama: "Sulawesi Utara", kotaKode: null, kotaNama: "Kabupaten Bolaang Mongondow Timur",
  kecamatanKode: null, kecamatanNama: "Modayag", kelurahanKode: "71.10.04.2022", kelurahanNama: null,
};
const RS = { id: "rs", isRoot: true, version: 9, nama: "RSUD", kode: "7111011", telp: "0431", ...ALAMAT_RS };
const UNIT = { ...RS, id: "u-1", isRoot: false, overrideAlamat: false, parentId: "rs", orgType: "dept", active: true, version: 1, email: null, gpsLat: null, gpsLng: null };

const dal = { findOrg: vi.fn(), findRootOrg: vi.fn(), createOrg: vi.fn(), updateOrgWithVersion: vi.fn() };
const layanan = makeRuanganService({ dal: dal as unknown as typeof asliDal });
const tambah = (alamat?: CreateUnitInput["alamat"]) =>
  layanan.createUnit({ parentId: "rs", nama: "HD", kode: "un1", orgType: "dept", active: true, alamat }, {} as Actor);
const ubah = (input: Partial<UpdateUnitInput>) => layanan.updateUnit("u-1", { expectedVersion: 1, ...input }, {} as Actor);

beforeEach(() => {
  vi.clearAllMocks();
  dal.findOrg.mockResolvedValue(UNIT);
  dal.findRootOrg.mockResolvedValue(RS);
  dal.createOrg.mockImplementation(async (data: object) => ({ ...UNIT, ...data }));
  dal.updateOrgWithVersion.mockResolvedValue(1);
});

describe("alamat unit dari Profil RS", () => {
  it("unit baru tanpa alamat sendiri memakai alamat RS persis, tanpa ikut kontak RS", async () => {
    await tambah(null);
    await tambah(undefined);
    for (const [data] of dal.createOrg.mock.calls) {
      expect(data).toMatchObject({ ...ALAMAT_RS, overrideAlamat: false });
      expect(data).toMatchObject({ parentId: "rs", kode: "UN1", telp: null });
      expect(data).not.toHaveProperty("isRoot");
    }
  });

  it("alamat sendiri: isian kosong menjadi null dan RT/RW rumah sakit tidak terbawa", async () => {
    await tambah({ jalan: "Jl. Lain", kelurahan: "", kodePos: "" });
    expect(dal.createOrg.mock.calls[0][0]).toMatchObject({ alamat: "Jl. Lain", kelurahanNama: null, kodePos: null, kelurahanKode: null, rtRw: null, overrideAlamat: true });
    expect(dal.findRootOrg).not.toHaveBeenCalled();
  });

  it("mengubah unit: null kembali ke alamat RS, tidak dikirim berarti tidak disentuh", async () => {
    await ubah({ alamat: null });
    expect(dal.updateOrgWithVersion.mock.calls[0][2]).toMatchObject({ ...ALAMAT_RS, overrideAlamat: false });
    await ubah({ nama: "Hemodialisa", telp: null });
    expect(dal.updateOrgWithVersion.mock.calls[1][2]).toEqual({ nama: "Hemodialisa", telp: null });
  });

  it("alamat sendiri yang kebetulan sama dengan RS tetap tercatat sebagai alamat sendiri", async () => {
    await ubah({ alamat: { jalan: ALAMAT_RS.alamat, kodeWilayah: ALAMAT_RS.kelurahanKode } });
    expect(dal.updateOrgWithVersion.mock.calls[0][2]).toMatchObject({ alamat: ALAMAT_RS.alamat, overrideAlamat: true });
    dal.findOrg.mockResolvedValue({ ...UNIT, overrideAlamat: true });
    expect((await ubah({ nama: "HD" })).ikutAlamatRs).toBe(false);
  });
});
