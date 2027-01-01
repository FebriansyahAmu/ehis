import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Akses } from "@/lib/akses/hakAkses";
import type { Actor } from "@/lib/auth/actor";

const palsu = vi.hoisted(() => ({ findById: vi.fn(), periksaAkses: vi.fn() }));
vi.mock("@/lib/db/prisma", () => ({ db: vi.fn(), transaction: vi.fn(), prisma: {} }));
vi.mock("@/lib/dal/kunjunganDal", () => palsu);
vi.mock("@/lib/services/akses/aksesPasien", () => palsu);

import { muatKunjungan } from "./clinicalScope";

const petugas = (...izin: string[]) => ({ permissions: new Set(izin), isSuperuser: false }) as unknown as Actor;
const PERAWAT = petugas("clinical.rekammedis:read");
const akses = (patch: Partial<Akses> = {}): Akses => ({ bebas: false, dalamUnit: true, menegakkan: true, dirawat: true, hak: null, ...patch });
const KUNJUNGAN = { id: "k-1", unit: "RawatInap", areaRawat: "Intensif" };

beforeEach(() => {
  vi.resetAllMocks();
  palsu.findById.mockResolvedValue(KUNJUNGAN);
});

describe("muatKunjungan", () => {
  it("meneruskan kunjungan dan hak aksesnya", async () => {
    const hak = akses({ hak: { jalur: "area", tulis: true, sampai: null } });
    palsu.periksaAkses.mockResolvedValue(hak);
    await expect(muatKunjungan("k-1", PERAWAT, { aksi: "tulis" })).resolves.toEqual({ kunjungan: KUNJUNGAN, akses: hak });
  });

  it("penolakan menyebut tempat pasien dan jalan keluarnya", async () => {
    palsu.periksaAkses.mockResolvedValue(akses());
    const onDenied = vi.fn();
    await expect(muatKunjungan("k-1", PERAWAT, { aksi: "tulis", onDenied })).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: expect.stringContaining("dirawat di Perawatan Intensif"),
      details: { aksesDitolak: { kunjunganId: "k-1", area: "Intensif", bisaDarurat: true } },
    });
    expect(onDenied).toHaveBeenCalledExactlyOnceWith(KUNJUNGAN);
  });

  it.each([
    ["pasien unit lain yang sudah pulang", PERAWAT, akses({ dalamUnit: false, dirawat: false })],
    ["petugas tanpa izin rekam medis", petugas(), akses()],
  ])("%s dijawab tidak ditemukan", async (_nama, actor, hasil) => {
    palsu.periksaAkses.mockResolvedValue(hasil);
    await expect(muatKunjungan("k-1", actor)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
