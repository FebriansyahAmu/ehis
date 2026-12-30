import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookies, redirect } = vi.hoisted(() => ({
  cookies: vi.fn(),
  redirect: vi.fn((tujuan: string) => {
    throw new Error(`ke ${tujuan}`);
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/auth/enforce", () => ({ isAuthEnforced: () => true }));
vi.mock("@/lib/auth/jwt", () => ({ ACCESS_TTL_SEC: 1800, verifyAccessToken: vi.fn() }));
vi.mock("@/lib/auth/rbacCache", () => ({ permissionsForRoles: vi.fn(async () => new Set(["clinical.cppt:read"])) }));
vi.mock("@/lib/auth/periksaSesi", () => ({ periksaSesi: vi.fn() }));
vi.mock("@/lib/services/authService", () => ({ authService: { claimsDariRefresh: vi.fn() } }));

import { getActor, getServerActor, sesiMasihBerlaku } from "@/lib/auth/actor";
import { actorHalaman } from "@/lib/auth/actorHalaman";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { periksaSesi } from "@/lib/auth/periksaSesi";
import { authService } from "@/lib/services/authService";

const CLAIMS = { sub: "u1", pegawaiId: "p1", roles: ["Dokter"], isGlobal: false, unitIds: [], careUnits: ["IGD"], areaKerja: ["IGD"], tokenVersion: 2, jti: "j" };
const permintaan = () => new Request("http://rs.test/api", { headers: { cookie: "ehis_at=token" } });

beforeEach(() => {
  vi.mocked(verifyAccessToken).mockResolvedValue(CLAIMS);
  vi.mocked(periksaSesi).mockResolvedValue("berlaku");
});

describe("getActor", () => {
  it("memeriksa akun pemilik token sebelum memberi identitas", async () => {
    await expect(getActor(permintaan())).resolves.toMatchObject({ userId: "u1", careUnits: ["IGD"], areaKerja: ["IGD"] });
    expect(periksaSesi).toHaveBeenCalledWith(CLAIMS);
  });

  it("menolak token yang tanda tangannya sah tetapi sesinya sudah diputus", async () => {
    vi.mocked(periksaSesi).mockResolvedValue("berakhir");
    await expect(getActor(permintaan())).rejects.toMatchObject({ code: "UNAUTHENTICATED", details: undefined });
    await expect(sesiMasihBerlaku(permintaan())).resolves.toBe(false);
  });

  it("menandai sesi yang hanya perlu disegarkan karena haknya berubah", async () => {
    vi.mocked(periksaSesi).mockResolvedValue("berubah");
    await expect(getActor(permintaan())).rejects.toMatchObject({ code: "UNAUTHENTICATED", details: { sesiBerubah: true } });
  });

  it("gangguan database tidak dianggap sesi habis", async () => {
    vi.mocked(periksaSesi).mockRejectedValue(new Error("putus"));
    await expect(getActor(permintaan())).rejects.toThrow("putus");
    await expect(sesiMasihBerlaku(permintaan())).rejects.toThrow("putus");
  });
});

describe("getServerActor", () => {
  it("memakai peran terbaru dari token penyegar saat token aksesnya sudah basi", async () => {
    cookies.mockResolvedValue({ get: (nama: string) => ({ value: nama }) });
    vi.mocked(periksaSesi).mockResolvedValue("berubah");
    vi.mocked(authService.claimsDariRefresh).mockResolvedValue({ ...CLAIMS, roles: ["Kasir"], tokenVersion: 3 });
    await expect(getServerActor()).resolves.toMatchObject({ roles: ["Kasir"] });
  });

  it("halaman hanya dialihkan ke halaman masuk bila sesinya memang ditolak", async () => {
    vi.mocked(periksaSesi).mockRejectedValue(new Error("putus"));
    vi.mocked(authService.claimsDariRefresh).mockRejectedValue(new Error("putus"));
    await expect(actorHalaman()).rejects.toThrow("putus");
    expect(redirect).not.toHaveBeenCalled();
    cookies.mockResolvedValue({ get: () => undefined });
    await expect(actorHalaman()).rejects.toThrow("ke /");
  });
});
