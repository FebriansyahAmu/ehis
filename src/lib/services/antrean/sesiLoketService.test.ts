import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findLoket: vi.fn(),
  findTerbukaLoket: vi.fn(),
  findTerbukaPetugas: vi.fn(),
  findById: vi.fn(),
  listLoketPos: vi.fn(),
  listMenungguLoket: vi.fn(),
  create: vi.fn(),
  tutup: vi.fn(),
  catat: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({ listMenungguLoket: palsu.listMenungguLoket }));
vi.mock("@/lib/dal/antrean/pengaturanDal", () => ({
  findLoket: palsu.findLoket,
  listLoketPos: palsu.listLoketPos,
}));
vi.mock("@/lib/dal/antrean/riwayatDal", () => ({ create: palsu.catat }));
vi.mock("@/lib/dal/antrean/sesiLoketDal", () => ({
  findTerbukaLoket: palsu.findTerbukaLoket,
  findTerbukaPetugas: palsu.findTerbukaPetugas,
  findById: palsu.findById,
  create: palsu.create,
  tutup: palsu.tutup,
}));
vi.mock("./antreanMapper", () => ({ toAntreanDTO: (a: object) => a }));
vi.mock("./mesinAntrean", () => ({ mesinAntrean: {} }));
vi.mock("./pelaku", () => ({ pelakuDari: async () => ({ nama: "Petugas B", userId: "u-2" }) }));

import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import { Errors } from "@/lib/errors/appError";
import type { MesinAntrean } from "./mesinAntrean";
import { makeSesiLoketService } from "./sesiLoketService";

const KINI = new Date("2026-12-23T01:00:00.000Z");
const KEMARIN = new Date("2026-12-22T01:00:00.000Z");
const ACTOR = { userId: "u-2" } as Actor;
const mesin = { langkah: vi.fn() };
const service = makeSesiLoketService({ clock: fixedClock(KINI), mesin: mesin as unknown as MesinAntrean });

const sesi = (dibukaAt: Date) => ({
  id: "s-1",
  loketId: "l-1",
  petugas: "Petugas A",
  petugasUserId: "u-1",
  jenisPasien: "Semua",
  dibukaAt,
  ditutupAt: null,
  loket: { id: "l-1", nama: "Loket 1", huruf: "A", posId: "pos-1", pos: { nama: "Pos 1" } },
});

const buka = () => service.buka({ loketId: "l-1", jenisPasien: "Semua" }, ACTOR);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.findLoket.mockResolvedValue({ id: "l-1" });
  palsu.findTerbukaLoket.mockResolvedValue(null);
  palsu.findTerbukaPetugas.mockResolvedValue(null);
  palsu.tutup.mockResolvedValue(true);
  palsu.create.mockResolvedValue({ ...sesi(KINI), petugas: "Petugas B", petugasUserId: "u-2" });
});

describe("buka loket", () => {
  it("menolak loket yang sedang dipakai hari ini", async () => {
    palsu.findTerbukaLoket.mockResolvedValue(sesi(KINI));
    await expect(buka()).rejects.toMatchObject({ code: "CONFLICT", message: "Loket 1 sedang dipakai Petugas A" });
    expect(palsu.create).not.toHaveBeenCalled();
  });

  it("menolak petugas yang masih membuka loket lain hari ini", async () => {
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI));
    await expect(buka()).rejects.toMatchObject({ code: "CONFLICT" });
    expect(palsu.create).not.toHaveBeenCalled();
  });

  it("menutup sesi kemarin yang tertinggal lalu membuka yang baru", async () => {
    palsu.findTerbukaLoket.mockResolvedValue(sesi(KEMARIN));
    await expect(buka()).resolves.toMatchObject({ petugas: "Petugas B", milikSaya: true });
    expect(palsu.tutup).toHaveBeenCalledWith("s-1", KINI, expect.anything());
    expect(palsu.catat.mock.calls.map(([c]) => c.aksi)).toEqual(["tutupLoket", "bukaLoket"]);
  });
});

describe("panggil berikutnya", () => {
  const milikSendiri = (dibukaAt: Date) => ({ ...sesi(dibukaAt), petugasUserId: "u-2" });
  const panggil = () => service.panggilBerikutnya("s-1", ACTOR);

  beforeEach(() => {
    palsu.listLoketPos.mockResolvedValue([
      { id: "l-1", nama: "Loket 1" },
      { id: "l-2", nama: "Loket 2" },
    ]);
    palsu.listMenungguLoket.mockResolvedValue([]);
    mesin.langkah.mockImplementation(async (a: object) => a);
  });

  it("menolak sesi yang dibuka hari sebelumnya", async () => {
    palsu.findById.mockResolvedValue(milikSendiri(KEMARIN));
    await expect(panggil()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(palsu.listMenungguLoket).not.toHaveBeenCalled();
  });

  it("antrean sendiri habis → membantu loket lain di pos yang sama", async () => {
    palsu.findById.mockResolvedValue(milikSendiri(KINI));
    palsu.listMenungguLoket.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "a-1", loketId: "l-2" }]);
    await expect(panggil()).resolves.toMatchObject({ antrean: { id: "a-1" }, membantuLoket: "Loket 2" });
  });

  it("nomor yang baru saja diambil petugas lain dilewati", async () => {
    palsu.findById.mockResolvedValue(milikSendiri(KINI));
    palsu.listMenungguLoket.mockResolvedValueOnce([
      { id: "a-1", loketId: "l-1" },
      { id: "a-2", loketId: "l-1" },
    ]);
    mesin.langkah.mockRejectedValueOnce(Errors.conflictVersion());
    await expect(panggil()).resolves.toMatchObject({ antrean: { id: "a-2" }, membantuLoket: null });
  });
});
