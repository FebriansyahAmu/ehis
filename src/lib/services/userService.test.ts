import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/prisma", () => ({
  transaction: (aksi: (tx: unknown) => unknown) => aksi({}),
  db: (tx: unknown) => tx,
  prisma: {},
}));

import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import { verifyPassword } from "@/lib/crypto/password";
import type * as AuthDal from "@/lib/dal/authDal";
import type * as PegawaiDal from "@/lib/dal/pegawaiDal";
import type * as RiwayatDal from "@/lib/dal/pengguna/riwayatAkunDal";
import type * as UserDal from "@/lib/dal/userDal";
import { makeUserService } from "@/lib/services/userService";

const KINI = new Date("2026-12-27T01:00:00.000Z");
const SANDI = "ruang-kerja-7";
const PEGAWAI = {
  namaLengkap: "Budi Santoso", gelarDepan: "dr.", gelarBelakang: "Sp.JP", email: null, nip: "P-1", unitKerja: "IGD", profesi: "Dokter Spesialis",
  spesialistik: "Jantung (Sp.JP)", isActive: true, penugasanRuangan: [],
};

const akun = (id: string, roles: string[], lain: Partial<UserDal.AkunEntity> = {}): UserDal.AkunEntity => ({
  id, username: id, status: "Active", lockedUntil: null, lastLoginAt: null, createdAt: KINI, pegawaiId: `peg-${id}`,
  roles: roles.map((key) => ({ role: { key } })), pegawai: PEGAWAI, ...lain,
});

const pelaku = (userId: string) => ({ userId, isSuperuser: true, permissions: new Set<string>() }) as unknown as Actor;

function bangun(isi: UserDal.AkunEntity[], tertukar: { username?: string; pegawai?: Record<string, unknown> | null } = {}) {
  const simpanan = new Map(isi.map((a) => [a.id, a]));
  const dal = {
    kunciPemilikPeran: vi.fn(),
    findById: vi.fn(async (id: string) => simpanan.get(id) ?? null),
    findByUsername: vi.fn(async (nama: string) => (nama === tertukar.username ? { id: "lain" } : null)),
    findByPegawaiId: vi.fn(async (id: string) => isi.find((a) => a.pegawaiId === id) ?? null),
    findRolesByKeys: vi.fn(async (kunci: string[]) => kunci.filter((k) => k !== "Entah").map((key) => ({ id: `r-${key}`, key }))),
    create: vi.fn(async ({ username, roleIds }: UserDal.CreateUserData) => akun(username, roleIds.map((r) => r.slice(2)))),
    replaceRoles: vi.fn(),
    ubah: vi.fn(),
  };
  const authDal = { bumpTokenVersion: vi.fn(), revokeAllUserRefresh: vi.fn() };
  const riwayatDal = { catat: vi.fn(), list: vi.fn() };
  const pegawai = tertukar.pegawai === undefined ? { isActive: true } : tertukar.pegawai;
  const svc = makeUserService({
    dal: dal as unknown as typeof UserDal,
    authDal: authDal as unknown as typeof AuthDal,
    riwayatDal: riwayatDal as unknown as typeof RiwayatDal,
    pegawaiDal: { findById: vi.fn(async () => pegawai) } as unknown as typeof PegawaiDal,
    clock: fixedClock(KINI),
  });
  return { svc, dal, authDal, riwayatDal };
}

const ADMIN = akun("admin", ["Admin"]);
const PENGELOLA = akun("pengelola", ["Registrasi"]);
const BARU = { pegawaiId: "peg-baru", username: "budi.santoso", password: SANDI, roles: ["Dokter"] };

beforeEach(() => vi.clearAllMocks());

describe("createUser", () => {
  it("membuat akun beserta perannya sekaligus, dengan kata sandi ter-hash", async () => {
    const { svc, dal, riwayatDal } = bangun([ADMIN]);
    const dto = await svc.createUser(BARU, pelaku("admin"));
    const dikirim = dal.create.mock.calls[0][0];
    expect(dikirim.roleIds).toEqual(["r-Dokter"]);
    expect(verifyPassword(SANDI, dikirim.passwordHash)).toBe(true);
    expect(dto).toMatchObject({ username: "budi.santoso", roles: ["Dokter"], namaTampil: "dr. Budi Santoso, Sp.JP", spesialistik: "Jantung (Sp.JP)" });
    expect(JSON.stringify(dto)).not.toContain("scrypt");
    expect(riwayatDal.catat).toHaveBeenCalledWith(
      "budi.santoso", [{ jenis: "dibuat", sebelum: [], sesudah: ["Dokter"] }], { olehId: "admin", olehNama: "dr. Budi Santoso, Sp.JP", dicatatAt: KINI }, expect.anything(),
    );
  });

  it("menunjuk isian username saat namanya sudah dipakai", async () => {
    const { svc, dal } = bangun([ADMIN], { username: "budi.santoso" });
    await expect(svc.createUser(BARU, pelaku("admin"))).rejects.toMatchObject({
      code: "CONFLICT", details: { fields: { username: expect.stringContaining("sudah dipakai") } },
    });
    expect(dal.create).not.toHaveBeenCalled();
  });

  it.each([
    ["pegawai tidak ada", { pegawai: null }, "NOT_FOUND"],
    ["pegawai tidak aktif", { pegawai: { isActive: false } }, "FORBIDDEN_STATE"],
  ])("menolak bila %s", async (_, tertukar, code) => {
    await expect(bangun([ADMIN], tertukar).svc.createUser(BARU, pelaku("admin"))).rejects.toMatchObject({ code });
  });

  it("menolak pegawai yang sudah berakun, peran yang tidak dikenal, dan kata sandi berisi username", async () => {
    const { svc } = bangun([ADMIN]);
    await expect(svc.createUser({ ...BARU, pegawaiId: "peg-admin" }, pelaku("admin"))).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(svc.createUser({ ...BARU, roles: ["Entah"] }, pelaku("admin"))).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(svc.createUser({ ...BARU, password: "Budi.Santoso1" }, pelaku("admin"))).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("hanya administrator yang boleh memberi peran Admin, menurut data terbaru dan bukan token", async () => {
    const { svc, dal } = bangun([PENGELOLA]);
    await expect(svc.createUser({ ...BARU, roles: ["Admin"] }, pelaku("pengelola"))).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dal.create).not.toHaveBeenCalled();
  });

  it("menolak petugas yang akunnya sudah ditangguhkan walau tokennya masih berlaku", async () => {
    const { svc } = bangun([akun("admin", ["Admin"], { status: "Suspended" })]);
    await expect(svc.createUser(BARU, pelaku("admin"))).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("updateUser", () => {
  const DEWI = akun("dewi", ["Perawat"]);

  it("mengubah peran dan username dalam satu simpanan, dan hanya menyegarkan sesinya", async () => {
    const { svc, dal, authDal, riwayatDal } = bangun([ADMIN, DEWI]);
    await svc.updateUser("dewi", { username: "dewi.lestari", roles: ["Perawat", "Kasir"] }, pelaku("admin"));
    expect(dal.replaceRoles).toHaveBeenCalledWith("dewi", ["r-Perawat", "r-Kasir"], expect.anything());
    expect(dal.ubah).toHaveBeenCalledWith("dewi", expect.objectContaining({ username: "dewi.lestari" }), expect.anything());
    expect(authDal.bumpTokenVersion).toHaveBeenCalledWith("dewi", expect.anything());
    expect(authDal.revokeAllUserRefresh).not.toHaveBeenCalled();
    expect(riwayatDal.catat.mock.calls[0][1]).toEqual([
      { jenis: "username", sebelum: ["dewi"], sesudah: ["dewi.lestari"] },
      { jenis: "peran", sebelum: ["Perawat"], sesudah: ["Perawat", "Kasir"] },
    ]);
  });

  it("username saja tidak menyentuh sesi", async () => {
    const { svc, authDal } = bangun([ADMIN, DEWI]);
    await svc.updateUser("dewi", { username: "dewi.lestari" }, pelaku("admin"));
    expect(authDal.bumpTokenVersion).not.toHaveBeenCalled();
  });

  it("akun milik pegawai yang sudah tidak aktif tidak bisa diaktifkan lagi", async () => {
    const { svc, dal } = bangun([ADMIN, akun("lama", ["Perawat"], { status: "Locked", pegawai: { ...PEGAWAI, isActive: false } })]);
    await expect(svc.updateUser("lama", { status: "Active" }, pelaku("admin"))).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(dal.ubah).not.toHaveBeenCalled();
  });

  it.each([
    ["ditangguhkan", { status: "Suspended" as const }],
    ["dinonaktifkan", { status: "Locked" as const }],
    ["diberi kata sandi baru", { password: SANDI }],
  ])("memutus semua sesi saat akun %s", async (_, isi) => {
    const { svc, authDal } = bangun([ADMIN, DEWI]);
    await svc.updateUser("dewi", isi, pelaku("admin"));
    expect(authDal.bumpTokenVersion).toHaveBeenCalledOnce();
    expect(authDal.revokeAllUserRefresh).toHaveBeenCalledWith("dewi", KINI, expect.anything());
  });

  it("tidak mengubah peran atau status akun sendiri, tetapi kata sandinya boleh", async () => {
    const { svc, dal } = bangun([ADMIN]);
    await expect(svc.updateUser("admin", { status: "Suspended" }, pelaku("admin"))).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(svc.updateUser("admin", { roles: ["Kasir"] }, pelaku("admin"))).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dal.ubah).not.toHaveBeenCalled();
    await svc.updateUser("admin", { password: SANDI }, pelaku("admin"));
    expect(dal.ubah).toHaveBeenCalledOnce();
  });

  it("melindungi akun administrator dari petugas yang bukan administrator", async () => {
    const { svc, dal } = bangun([ADMIN, PENGELOLA, DEWI]);
    await expect(svc.updateUser("admin", { password: SANDI }, pelaku("pengelola"))).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(svc.updateUser("dewi", { roles: ["Admin"] }, pelaku("pengelola"))).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dal.ubah).not.toHaveBeenCalled();
    expect(dal.replaceRoles).not.toHaveBeenCalled();
  });

  it("menerima nilai yang sama tanpa menganggapnya perubahan", async () => {
    const { svc, dal, riwayatDal } = bangun([ADMIN]);
    await svc.updateUser("admin", { roles: ["Admin"], status: "Active", username: "admin" }, pelaku("admin"));
    expect(riwayatDal.catat).not.toHaveBeenCalled();
    expect(dal.ubah).not.toHaveBeenCalled();
    expect(dal.replaceRoles).not.toHaveBeenCalled();
    expect(dal.findByUsername).not.toHaveBeenCalled();
  });

  it("menampilkan kunci sementara hanya selama masih berlaku", async () => {
    const nanti = new Date(KINI.getTime() + 60_000);
    const { svc } = bangun([ADMIN, akun("a", [], { lockedUntil: nanti }), akun("b", [], { lockedUntil: KINI })]);
    expect((await svc.updateUser("a", { username: "a.b" }, pelaku("admin"))).terkunciSampai).toBe(nanti.toISOString());
    expect((await svc.updateUser("b", { username: "b.c" }, pelaku("admin"))).terkunciSampai).toBeNull();
  });
});
