import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/prisma", () => ({ transaction: vi.fn(), db: vi.fn(), prisma: {} }));

import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import type { Tx } from "@/lib/db/prisma";
import type * as AuthDal from "@/lib/dal/authDal";
import type * as RiwayatDal from "@/lib/dal/pengguna/riwayatAkunDal";
import type * as UserDal from "@/lib/dal/userDal";
import { makeAkunPegawaiService, type PerubahanPegawai } from "./akunPegawaiService";

const KINI = new Date("2026-12-27T02:00:00.000Z");
const TX = {} as Tx;
const akun = (id: string, peran: string, status = "Active") => ({
  id, status, roles: [{ role: { key: peran } }], pegawai: { namaLengkap: id, gelarDepan: null, gelarBelakang: null },
});
const ISI = { admin: akun("admin", "Admin"), sdm: akun("sdm", "Registrasi"), dewi: akun("dewi", "Perawat"), lama: akun("lama", "Perawat", "Locked") };

function bangun() {
  const urutan: string[] = [];
  const cari = (id: string) => ISI[id as keyof typeof ISI] ?? null;
  const dal = {
    kunciPemilikPeran: vi.fn(async () => void urutan.push("kunci")),
    findById: vi.fn(async (id: string) => cari(id)),
    findByPegawaiId: vi.fn(async (id: string) => {
      urutan.push("cari");
      return cari(id);
    }),
    ubah: vi.fn(),
  };
  const authDal = { bumpTokenVersion: vi.fn(), revokeAllUserRefresh: vi.fn() };
  const riwayatDal = { catat: vi.fn() };
  const svc = makeAkunPegawaiService({
    dal: dal as unknown as typeof UserDal,
    authDal: authDal as unknown as typeof AuthDal,
    riwayatDal: riwayatDal as unknown as typeof RiwayatDal,
    clock: fixedClock(KINI),
  });
  const ubah = (pegawaiId: string, isi: Partial<PerubahanPegawai> = {}, oleh = "admin") =>
    svc.selaraskan(
      { pegawaiId, unitLama: "IGD", unitBaru: "IGD", alasanBerhenti: "Data pegawainya dihapus", ...isi },
      { userId: oleh, permissions: new Set<string>() } as unknown as Actor,
      TX,
    );
  const tugaskan = (pegawaiId: string) =>
    svc.catatPenugasan({ pegawaiId, sebelum: [], sesudah: ["ICU (R-1)"] }, { userId: "admin", permissions: new Set<string>() } as unknown as Actor, TX);
  return { ubah, tugaskan, dal, authDal, riwayatDal, urutan };
}

describe("selaraskan akun dengan data pegawai", () => {
  it("menonaktifkan akun, memutus sesi, dan mencatat alasannya saat pegawai berhenti", async () => {
    const { ubah, dal, authDal, riwayatDal, urutan } = bangun();
    await ubah("dewi");
    expect(dal.ubah).toHaveBeenCalledWith("dewi", { status: "Locked" }, TX);
    expect(authDal.revokeAllUserRefresh).toHaveBeenCalledWith("dewi", KINI, TX);
    expect(riwayatDal.catat).toHaveBeenCalledWith(
      "dewi", [{ jenis: "status", sebelum: ["Active"], sesudah: ["Locked"], alasan: "Data pegawainya dihapus" }],
      { olehId: "admin", olehNama: "admin", dicatatAt: KINI }, TX,
    );
    expect(urutan).toEqual(["kunci", "cari"]);
  });

  it("menolak menghapus pegawai milik akun sendiri atau milik administrator", async () => {
    const { ubah, dal } = bangun();
    await expect(ubah("admin")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(ubah("admin", {}, "sdm")).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dal.ubah).not.toHaveBeenCalled();
  });

  it("perubahan unit kerja tercatat dan hanya menyegarkan sesi", async () => {
    const { ubah, authDal, riwayatDal } = bangun();
    await ubah("dewi", { unitBaru: "IGD, Rawat Inap", alasanBerhenti: null });
    expect(riwayatDal.catat.mock.calls[0][1]).toEqual([{ jenis: "unit_kerja", sebelum: ["IGD"], sesudah: ["IGD", "Rawat Inap"] }]);
    expect(authDal.bumpTokenVersion).toHaveBeenCalledOnce();
    expect(authDal.revokeAllUserRefresh).not.toHaveBeenCalled();
    await ubah("dewi", { unitLama: "IGD, IGD", unitBaru: "IGD, ICU", alasanBerhenti: null });
    expect(authDal.bumpTokenVersion).toHaveBeenCalledTimes(2);
  });

  it("penugasan ruangan tercatat dan hanya menyegarkan sesi pemilik akunnya", async () => {
    const { tugaskan, authDal, riwayatDal } = bangun();
    await tugaskan("dewi");
    expect(riwayatDal.catat.mock.calls[0].slice(0, 2)).toEqual(["dewi", [{ jenis: "penugasan", sebelum: [], sesudah: ["ICU (R-1)"] }]]);
    expect(authDal.bumpTokenVersion).toHaveBeenCalledWith("dewi", TX);
    expect(authDal.revokeAllUserRefresh).not.toHaveBeenCalled();
    await tugaskan("tanpa-akun");
    expect(riwayatDal.catat).toHaveBeenCalledOnce();
  });

  it("tidak melakukan apa pun bila tidak menyangkut akun", async () => {
    const { ubah, dal, riwayatDal } = bangun();
    await ubah("dewi", { unitBaru: "IGD ", alasanBerhenti: null });
    expect(dal.kunciPemilikPeran).not.toHaveBeenCalled();
    await ubah("tanpa-akun");
    await ubah("lama");
    expect(riwayatDal.catat).not.toHaveBeenCalled();
  });
});
