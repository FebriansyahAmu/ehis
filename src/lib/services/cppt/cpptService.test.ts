import { beforeEach, describe, expect, it, vi } from "vitest";
import { fixedClock } from "@/lib/core/clock";
import type { Actor } from "@/lib/auth/actor";
import type { CpptItemInput } from "@/lib/schemas/cppt/cppt";

const dal = vi.hoisted(() => ({
  findById: vi.fn(), list: vi.fn(), create: vi.fn(), ubahBilaVersi: vi.fn(), tandai: vi.fn(),
  softDelete: vi.fn(), catatRiwayat: vi.fn(), listRiwayat: vi.fn(),
}));
const kunjungan = vi.hoisted(() => ({ unit: "RawatInap" }));
const pegawai = vi.hoisted(() => ({ nama: "Ns. Rina", profesi: "Perawat" as string | null }));

vi.mock("@/lib/dal/cppt/cpptDal", () => dal);
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: async () => ({ id: "k1", unit: kunjungan.unit }) }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (kerja: (tx: unknown) => unknown) => kerja("tx") }));
vi.mock("@/lib/services/actorName", () => ({
  muatPencatat: async () => pegawai,
  resolveActorNama: async () => pegawai.nama,
}));

import { makeCpptService } from "./cpptService";

const SAAT = new Date("2026-12-25T03:00:00Z");
const service = makeCpptService({ clock: fixedClock(SAAT) });

const catatan = {
  id: "c1", kunjunganId: "k1", deletedAt: null, profesi: "Dokter", penulis: "dr. Budi", jenisCatatan: "SOAP",
  subjektif: "Sesak", objektif: null, asesmen: null, planning: "Antibiotik 3 hari", instruksi: null,
  tbakPemberi: null, tbakMetode: null, tbakTulis: null, tbakBaca: null, tbakKonfirmasi: null,
  verified: true as boolean | null, verifiedBy: "dr. Sari" as string | null, verifiedAt: new Date("2026-12-25T02:00:00Z") as Date | null,
  flagged: false, waktuCatatan: new Date("2026-12-25T01:00:00Z"), authorUserId: "u-budi", version: 4, _count: { riwayat: 0 },
};
const belumDiverifikasi = { ...catatan, verified: false, verifiedBy: null, verifiedAt: null };
const akun = (userId: string, roles: string[] = [], isSuperuser = false) => ({ userId, pegawaiId: "p1", isSuperuser, roles }) as unknown as Actor;
const budi = akun("u-budi", ["Dokter"]);
const soap = (isi: Partial<CpptItemInput> = {}): CpptItemInput => ({ jenisCatatan: "SOAP", subjektif: "Nyeri", ...isi });

beforeEach(() => {
  vi.clearAllMocks();
  kunjungan.unit = "RawatInap";
  Object.assign(pegawai, { nama: "Ns. Rina", profesi: "Perawat" });
  dal.findById.mockResolvedValue(catatan);
  dal.ubahBilaVersi.mockResolvedValue(true);
  dal.create.mockImplementation(async (data) => ({ ...catatan, ...data }));
});

describe("mengubah dan menghapus catatan", () => {
  it.each([["petugas lain", akun("u-rina")], ["admin", akun("u-admin", ["Admin"], true)]])("%s tidak bisa", async (_, actor) => {
    await expect(service.update("k1", "c1", { expectedVersion: 4, planning: "5 hari" }, actor)).rejects.toMatchObject({ httpStatus: 403 });
    await expect(service.remove("k1", "c1", actor)).rejects.toMatchObject({ httpStatus: 403 });
    expect(dal.ubahBilaVersi).not.toHaveBeenCalled();
    expect(dal.softDelete).not.toHaveBeenCalled();
  });

  it("isi lama dan verifikasinya disimpan sebelum diganti", async () => {
    await service.update("k1", "c1", { expectedVersion: 4, planning: "Antibiotik 5 hari" }, budi);
    expect(dal.ubahBilaVersi).toHaveBeenCalledWith("c1", 4, expect.objectContaining({
      planning: "Antibiotik 5 hari", subjektif: "Sesak", verified: false, verifiedBy: null, verifiedByUserId: null, verifiedAt: null,
    }), "tx");
    expect(dal.catatRiwayat).toHaveBeenCalledWith({
      cpptId: "c1", versi: 4, isi: expect.objectContaining({ planning: "Antibiotik 3 hari", subjektif: "Sesak" }),
      verifiedBy: "dr. Sari", verifiedAt: catatan.verifiedAt, diubahOleh: "u-budi", diubahNama: "Ns. Rina", diubahPada: SAAT,
    }, "tx");
  });

  it("simpan tanpa perubahan tidak membatalkan verifikasi", async () => {
    const hasil = await service.update("k1", "c1", { expectedVersion: 4, subjektif: "Sesak", objektif: "", planning: "Antibiotik 3 hari" }, budi);
    expect(hasil.verified).toBe(true);
    expect(dal.ubahBilaVersi).not.toHaveBeenCalled();
  });

  it("catatan yang berubah sejak dibuka ditolak, juga bila berubah tepat saat disimpan", async () => {
    await expect(service.update("k1", "c1", { expectedVersion: 3, planning: "x" }, budi)).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
    dal.ubahBilaVersi.mockResolvedValue(false);
    await expect(service.update("k1", "c1", { expectedVersion: 4, planning: "x" }, budi)).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
    expect(dal.catatRiwayat).not.toHaveBeenCalled();
  });

  it("catatan yang sudah perlu verifikasi tetap perlu sesudah jenisnya diganti", async () => {
    kunjungan.unit = "RawatJalan";
    await service.update("k1", "c1", { expectedVersion: 4, planning: "x" }, budi);
    expect(dal.ubahBilaVersi.mock.calls[0][2]).toMatchObject({ verified: false });
  });
});

describe("verifikasi", () => {
  beforeEach(() => dal.findById.mockResolvedValue(belumDiverifikasi));

  it.each([["perawat", ["Perawat"], false], ["admin", ["Admin"], true]])("%s tidak bisa memverifikasi", async (_, roles, admin) => {
    await expect(service.verify("k1", "c1", { expectedVersion: 4 }, akun("u-x", roles, admin))).rejects.toMatchObject({ httpStatus: 403 });
    expect(dal.ubahBilaVersi).not.toHaveBeenCalled();
  });

  it("dokter mana pun bisa, dan akunnya tercatat", async () => {
    await service.verify("k1", "c1", { expectedVersion: 4 }, akun("u-sari", ["Dokter"]));
    expect(dal.ubahBilaVersi).toHaveBeenCalledWith("c1", 4, {
      verified: true, verifiedBy: "Ns. Rina", verifiedByUserId: "u-sari", verifiedAt: SAAT,
    });
  });

  it("isi yang berubah sejak dibaca dokter tidak ikut terverifikasi", async () => {
    dal.ubahBilaVersi.mockResolvedValue(false);
    await expect(service.verify("k1", "c1", { expectedVersion: 3 }, budi)).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
  });

  it("verifikasi yang sudah ada tidak ditimpa", async () => {
    dal.findById.mockResolvedValue(catatan);
    await expect(service.verify("k1", "c1", { expectedVersion: 4 }, budi)).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

describe("catatan baru", () => {
  const dibuat = () => dal.create.mock.calls[0][0];

  it("profesi berasal dari data pegawai, bukan dari peran atau browser", async () => {
    pegawai.profesi = "Bidan";
    await service.add("k1", { ...soap(), profesi: "Dokter" } as CpptItemInput, akun("u-rina", ["Perawat"]));
    expect(dibuat()).toMatchObject({ profesi: "Bidan", penulis: "Ns. Rina", authorUserId: "u-rina" });
  });

  it.each([
    ["RawatInap", "SOAP", false],
    ["IGD", "SBAR", false],
    ["RawatJalan", "SOAP", null],
  ])("%s %s: verified awal %s", async (unit, jenis, verified) => {
    kunjungan.unit = unit;
    await service.add("k1", soap({ jenisCatatan: jenis as CpptItemInput["jenisCatatan"] }), budi);
    expect(dibuat().verified).toBe(verified);
  });

  it("instruksi lisan wajib diverifikasi di semua unit", async () => {
    kunjungan.unit = "RawatJalan";
    await service.add("k1", {
      jenisCatatan: "TBAK", instruksi: "Beri O2", tbakPemberi: "dr. Sari", tbakMetode: "Telepon", tbakTulis: true, tbakBaca: true, tbakKonfirmasi: true,
    }, budi);
    expect(dibuat().verified).toBe(false);
  });

  it("permintaan yang dikirim ulang mengembalikan catatan yang sudah tersimpan", async () => {
    dal.create.mockRejectedValue(Object.assign(new Error("unik"), { code: "P2002" }));
    expect((await service.add("k1", soap(), budi, "c1")).id).toBe("c1");
    await expect(service.add("k1", soap(), akun("u-rina"), "c1")).rejects.toMatchObject({ code: "P2002" });
    await expect(service.add("k-lain", soap(), budi, "c1")).rejects.toMatchObject({ code: "P2002" });
  });
});
