import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ findById: vi.fn() }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: palsu.findById }));
vi.mock("@/lib/services/kunjungan/pembatalanService", () => ({ pembatalanService: {} }));
vi.mock("./mesinAntrean", () => ({ mesinAntrean: {} }));

import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { makeTidakHadirService } from "./tidakHadirService";

const TX = {} as Tx;
const SISTEM = { nama: "Sistem", userId: null };
const SEP = { status: "Terbit", noSep: "SEP-1", deletedAt: null };

const mesin = { langkahWajib: vi.fn() };
const gugurkan = vi.fn();
const { tandai } = makeTidakHadirService({ mesin, gugurkan });

const antrean = (status: string, kunjungan: object | null = null) => ({ id: "a-1", status, kunjungan }) as AntreanEntity;
const tercatat = () => mesin.langkahWajib.mock.calls.map((c) => [c[1], c[4]]);

beforeEach(() => {
  vi.resetAllMocks();
  mesin.langkahWajib.mockImplementation(async (a: object) => a);
});

describe("tidak hadir", () => {
  it.each([
    ["Booked", "Pasien tidak datang pada hari pemeriksaan"],
    ["DipanggilAdmisi", "Pasien tidak datang saat dipanggil di loket admisi"],
    ["DilayaniAdmisi", "Pendaftaran di loket admisi tidak diselesaikan"],
  ])("%s tanpa kunjungan: hanya antreannya yang ditutup", async (status, alasan) => {
    await tandai(antrean(status), SISTEM, TX, "l-1");
    expect(tercatat()).toEqual([
      ["tidakHadir", { loketId: "l-1", keterangan: alasan, patch: { alasanBatal: alasan } }],
    ]);
    expect(gugurkan).not.toHaveBeenCalled();
  });

  it("kunjungannya ikut dibatalkan dengan alasan yang sama, sebelum antreannya", async () => {
    const kunjungan = { id: "k-1", status: "Registered", sep: null };
    palsu.findById.mockResolvedValue(kunjungan);
    await tandai(antrean("Booked", { id: "k-1" }), SISTEM, TX);
    expect(gugurkan).toHaveBeenCalledExactlyOnceWith(kunjungan, "Pasien tidak datang pada hari pemeriksaan", TX);
    expect(gugurkan.mock.invocationCallOrder[0]).toBeLessThan(mesin.langkahWajib.mock.invocationCallOrder[0]);
  });

  it("kunjungan yang sudah dibatalkan tidak dibatalkan lagi", async () => {
    palsu.findById.mockResolvedValue({ id: "k-1", status: "Cancelled", sep: SEP });
    await tandai(antrean("Booked", { id: "k-1" }), SISTEM, TX);
    expect(gugurkan).not.toHaveBeenCalled();
    expect(tercatat()).toHaveLength(1);
  });

  it("SEP yang sudah terbit ditangani dahulu", async () => {
    palsu.findById.mockResolvedValue({ id: "k-1", status: "Registered", sep: SEP });
    await expect(tandai(antrean("Booked", { id: "k-1" }), SISTEM, TX)).rejects.toMatchObject({
      code: "FORBIDDEN_STATE",
      message: expect.stringContaining("SEP"),
    });
    expect(gugurkan).not.toHaveBeenCalled();
    expect(tercatat()).toEqual([]);
  });

  it("kunjungan yang sudah dilayani menahan antreannya", async () => {
    palsu.findById.mockResolvedValue({ id: "k-1", status: "Registered", sep: null });
    gugurkan.mockRejectedValue(Errors.forbiddenState("sudah ada rekam medis"));
    await expect(tandai(antrean("Booked", { id: "k-1" }), SISTEM, TX)).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(tercatat()).toEqual([]);
  });
});
