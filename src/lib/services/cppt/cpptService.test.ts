import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";

const palsu = vi.hoisted(() => ({ findById: vi.fn(), update: vi.fn(), softDelete: vi.fn() }));
vi.mock("@/lib/dal/cppt/cpptDal", () => palsu);
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: async () => ({ id: "k1" }) }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Rina" }));

import { cpptService } from "./cpptService";

const catatan = {
  id: "c1", kunjunganId: "k1", deletedAt: null, profesi: "Dokter", penulis: "dr. Budi", jenisCatatan: "SOAP",
  subjektif: "Sesak", objektif: null, asesmen: null, planning: "Antibiotik 3 hari", instruksi: null,
  tbakPemberi: null, tbakMetode: null, tbakTulis: null, tbakBaca: null, tbakKonfirmasi: null,
  verified: true, verifiedBy: "dr. Sari", verifiedAt: new Date("2026-12-25T02:00:00Z"), flagged: false,
  waktuCatatan: new Date("2026-12-25T01:00:00Z"), authorUserId: "u-budi",
};
const akun = (userId: string, isSuperuser = false) => ({ userId, isSuperuser, roles: [] }) as unknown as Actor;
const BUKAN_PENULIS: [string, Actor][] = [["petugas lain", akun("u-rina")], ["admin", akun("u-admin", true)]];

beforeEach(() => {
  vi.clearAllMocks();
  palsu.findById.mockResolvedValue(catatan);
});

describe("catatan CPPT hanya dikelola penulisnya", () => {
  it.each(BUKAN_PENULIS)("%s tidak bisa mengubah", async (_, actor) => {
    await expect(cpptService.update("k1", "c1", { planning: "Antibiotik 5 hari" }, actor)).rejects.toMatchObject({ httpStatus: 403 });
    expect(palsu.update).not.toHaveBeenCalled();
  });

  it.each(BUKAN_PENULIS)("%s tidak bisa menghapus", async (_, actor) => {
    await expect(cpptService.remove("k1", "c1", actor)).rejects.toMatchObject({ httpStatus: 403 });
    expect(palsu.softDelete).not.toHaveBeenCalled();
  });

  it("penulis bisa mengubah dan menghapus", async () => {
    await cpptService.update("k1", "c1", { planning: "Antibiotik 5 hari" }, akun("u-budi"));
    expect(palsu.update).toHaveBeenCalledWith("c1", expect.objectContaining({ planning: "Antibiotik 5 hari", verified: false }));
    await cpptService.remove("k1", "c1", akun("u-budi"));
    expect(palsu.softDelete).toHaveBeenCalledWith("c1");
  });

  it("catatan tanpa penulis tidak bisa diubah siapa pun", async () => {
    palsu.findById.mockResolvedValue({ ...catatan, authorUserId: null });
    await expect(cpptService.update("k1", "c1", { planning: "x" }, akun("u-rina"))).rejects.toMatchObject({ httpStatus: 403 });
  });
});
