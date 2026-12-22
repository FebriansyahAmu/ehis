import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ findById: vi.fn(), findTerbukaPetugas: vi.fn() }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/auth/actor", () => ({
  assertCan: (actor: { permissions: Set<string> }, resource: string, action: string) => {
    if (!actor.permissions.has(`${resource}:${action}`)) throw Object.assign(new Error(), { code: "FORBIDDEN" });
  },
}));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({ findById: palsu.findById }));
vi.mock("@/lib/dal/antrean/riwayatDal", () => ({}));
vi.mock("@/lib/dal/antrean/sesiLoketDal", () => ({ findTerbukaPetugas: palsu.findTerbukaPetugas }));
vi.mock("./antreanMapper", () => ({ toAntreanDTO: (a: object) => a }));
vi.mock("./mesinAntrean", () => ({ mesinAntrean: {} }));
vi.mock("./pelaku", () => ({ pelakuDari: async () => ({ nama: "Petugas A", userId: "u-1" }) }));

import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import { makeAntreanService } from "./antreanService";
import type { MesinAntrean } from "./mesinAntrean";

const KINI = new Date("2026-12-23T03:00:00.000Z");
const KEMARIN = new Date("2026-12-22T03:00:00.000Z");
const pengguna = (...izin: string[]) => ({ userId: "u-1", permissions: new Set(izin) }) as unknown as Actor;
const FARMASI = pengguna("antrean.antrean:update");
const LOKET = pengguna("antrean.antrean:update", "antrean.loket:create");

const mesin = { langkahWajib: vi.fn() };
const service = makeAntreanService({ clock: fixedClock(KINI), mesin: mesin as unknown as MesinAntrean });
const panggil = (status: string, actor: Actor) => {
  palsu.findById.mockResolvedValue({ id: "a-1", version: 1, status, loketId: "l-1" });
  return service.ubahStatus("a-1", { aksi: "panggil", expectedVersion: 1 }, actor);
};
const dijalankan = () => mesin.langkahWajib.mock.calls.map((c) => [c[1], c[4].loketId]);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.findTerbukaPetugas.mockResolvedValue(null);
});

describe("ubahStatus", () => {
  it("petugas farmasi hanya bisa memanggil pasien di tahap farmasi", async () => {
    await panggil("MenungguFarmasi", FARMASI);
    expect(dijalankan()).toEqual([["panggilFarmasi", undefined]]);
    await expect(panggil("MenungguAdmisi", FARMASI)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mesin.langkahWajib).toHaveBeenCalledTimes(1);
  });

  it("petugas loket memanggil dari loket yang dibukanya hari ini", async () => {
    palsu.findTerbukaPetugas.mockResolvedValue({ loketId: "l-9", dibukaAt: KINI });
    await panggil("MenungguAdmisi", LOKET);
    expect(dijalankan()).toEqual([["panggilAdmisi", "l-9"]]);
  });

  it("sesi loket kemarin tidak dipakai sebagai tempat memanggil", async () => {
    palsu.findTerbukaPetugas.mockResolvedValue({ loketId: "l-9", dibukaAt: KEMARIN });
    await panggil("MenungguAdmisi", LOKET);
    expect(dijalankan()).toEqual([["panggilAdmisi", "l-1"]]);
  });

  it("menolak versi yang sudah basi", async () => {
    palsu.findById.mockResolvedValue({ id: "a-1", version: 2, status: "MenungguAdmisi" });
    await expect(
      service.ubahStatus("a-1", { aksi: "panggil", expectedVersion: 1 }, LOKET),
    ).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
  });
});
