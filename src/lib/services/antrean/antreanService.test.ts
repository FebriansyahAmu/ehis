import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findById: vi.fn(),
  listMilikPasien: vi.fn(),
  findPasien: vi.fn(),
  findTerbukaPetugas: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/auth/actor", () => ({
  assertCan: (actor: { permissions: Set<string> }, resource: string, action: string) => {
    if (!actor.permissions.has(`${resource}:${action}`)) throw Object.assign(new Error(), { code: "FORBIDDEN" });
  },
}));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({
  findById: palsu.findById,
  listMilikPasien: palsu.listMilikPasien,
}));
vi.mock("@/lib/dal/antrean/identitasDal", () => ({ findPasien: palsu.findPasien }));
vi.mock("@/lib/dal/antrean/riwayatDal", () => ({}));
vi.mock("@/lib/dal/antrean/sesiLoketDal", () => ({ findTerbukaPetugas: palsu.findTerbukaPetugas }));
vi.mock("./checkinService", () => ({ checkinService: {} }));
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

const mesin = { langkahWajib: vi.fn(), perbarui: vi.fn() };
const checkin = vi.fn();
const service = makeAntreanService({ clock: fixedClock(KINI), mesin: mesin as unknown as MesinAntrean, checkin });
const panggil = (status: string, actor: Actor) => {
  palsu.findById.mockResolvedValue({ id: "a-1", version: 1, status, loketId: "l-1" });
  return service.ubahStatus("a-1", { aksi: "panggil", expectedVersion: 1 }, actor);
};
const sesi = (dibukaAt: Date, layanan = "Admisi") => ({ loketId: "l-9", dibukaAt, loket: { pos: { layanan } } });
const dijalankan = () => mesin.langkahWajib.mock.calls.map((c) => [c[1], c[4].loketId]);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.findTerbukaPetugas.mockResolvedValue(null);
});

describe("batal", () => {
  const batal = () => service.batal("a-1", { expectedVersion: 1, alasan: "Pasien pulang" }, LOKET);

  it("mencatat loket yang sedang dibuka petugas", async () => {
    palsu.findById.mockResolvedValue({ id: "a-1", version: 1, status: "MenungguAdmisi", loketId: "l-1", kunjungan: null });
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI));
    await batal();
    expect(dijalankan()).toEqual([["batal", "l-9"]]);
  });

  it("menolak antrean yang sudah terhubung ke kunjungan", async () => {
    palsu.findById.mockResolvedValue({ id: "a-1", version: 1, status: "MenungguPoli", kunjungan: { id: "k-1" } });
    await expect(batal()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });
});

describe("tautkanPasien", () => {
  const ANTREAN = { id: "a-1", version: 4, status: "DilayaniAdmisi", tanggal: KINI, pasien: null };
  const tautkan = (actor = LOKET) => service.tautkanPasien("a-1", { noRm: "26120001", expectedVersion: 4 }, actor);

  beforeEach(() => {
    palsu.findById.mockResolvedValue(ANTREAN);
    palsu.findPasien.mockResolvedValue({ id: "p-1" });
    palsu.listMilikPasien.mockResolvedValue([]);
  });

  it("mencatat pasien di antreannya", async () => {
    await tautkan();
    expect(mesin.perbarui.mock.calls[0].slice(0, 3)).toEqual([ANTREAN, "tautkanPasien", { pasienId: "p-1" }]);
  });

  it("ditolak bila antreannya sudah punya kunjungan", async () => {
    palsu.findById.mockResolvedValue({ ...ANTREAN, status: "Booked", kunjungan: { id: "k-1" } });
    await expect(tautkan()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(mesin.perbarui).not.toHaveBeenCalled();
  });

  it("mengulang pasien yang sama tidak mengubah apa pun", async () => {
    palsu.findById.mockResolvedValue({ ...ANTREAN, pasien: { id: "p-1" } });
    await expect(tautkan()).resolves.toMatchObject({ pasien: { id: "p-1" } });
    expect(mesin.perbarui).not.toHaveBeenCalled();
  });

  it.each([
    ["sudah milik pasien lain", { pasien: { id: "p-2" } }, "CONFLICT"],
    ["sudah lewat admisi", { status: "MenungguPoli" }, "FORBIDDEN_STATE"],
  ])("ditolak bila antreannya %s", async (_, ubah, code) => {
    palsu.findById.mockResolvedValue({ ...ANTREAN, ...ubah });
    await expect(tautkan()).rejects.toMatchObject({ code });
    expect(mesin.perbarui).not.toHaveBeenCalled();
  });

  it("ditolak bila pasien masih memegang nomor lain", async () => {
    palsu.listMilikPasien.mockResolvedValue([{ id: "a-2", awalan: "JAN", angka: 3, status: "MenungguAdmisi" }]);
    await expect(tautkan()).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("JAN-03") });
  });

  it("hanya untuk petugas loket", async () => {
    await expect(tautkan(FARMASI)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("ubahStatus", () => {
  it("petugas farmasi tidak bisa memanggil dari papan pendaftaran", async () => {
    await expect(panggil("MenungguAdmisi", FARMASI)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it("petugas loket memanggil dari loket yang dibukanya hari ini", async () => {
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI));
    await panggil("MenungguAdmisi", LOKET);
    expect(dijalankan()).toEqual([["panggilAdmisi", "l-9"]]);
  });

  it.each([
    ["sesi loket kemarin", sesi(KEMARIN)],
    ["sesi loket farmasi", sesi(KINI, "Farmasi")],
  ])("%s tidak dipakai sebagai tempat memanggil", async (_, terbuka) => {
    palsu.findTerbukaPetugas.mockResolvedValue(terbuka);
    await panggil("MenungguAdmisi", LOKET);
    expect(dijalankan()).toEqual([["panggilAdmisi", "l-1"]]);
  });

  const hadir = (status: string, actor = LOKET) => {
    palsu.findById.mockResolvedValue({ id: "a-1", version: 1, status });
    return service.ubahStatus("a-1", { aksi: "hadir", expectedVersion: 1 }, actor);
  };

  it("pasien booking yang datang ke loket check-in di loket itu", async () => {
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI));
    await hadir("Booked");
    expect(checkin).toHaveBeenCalledWith(expect.objectContaining({ id: "a-1" }), LOKET, { loketId: "l-9" });
  });

  it("pasien yang sudah check-in tidak dicatat dua kali", async () => {
    await expect(hadir("MenungguAdmisi")).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(checkin).not.toHaveBeenCalled();
  });

  it("booking yang sudah punya kunjungan tidak bisa ditandai tidak hadir dari papan", async () => {
    palsu.findById.mockResolvedValue({ id: "a-1", version: 1, status: "DipanggilAdmisi", kunjungan: { id: "k-1" } });
    await expect(
      service.ubahStatus("a-1", { aksi: "tidakHadir", expectedVersion: 1 }, LOKET),
    ).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
  });

  it("menolak versi yang sudah basi", async () => {
    palsu.findById.mockResolvedValue({ id: "a-1", version: 2, status: "MenungguAdmisi" });
    await expect(
      service.ubahStatus("a-1", { aksi: "panggil", expectedVersion: 1 }, LOKET),
    ).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
  });
});
