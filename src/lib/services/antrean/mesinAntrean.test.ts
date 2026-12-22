import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/antrean/antreanDal", () => ({}));
vi.mock("@/lib/dal/antrean/riwayatDal", () => ({}));
vi.mock("@/lib/dal/antrean/siaranDal", () => ({}));
vi.mock("@/lib/dal/antrean/taskDal", () => ({}));

import { fixedClock } from "@/lib/core/clock";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import type { Tx } from "@/lib/db/prisma";
import { makeMesinAntrean } from "./mesinAntrean";

const KINI = new Date("2026-12-23T02:00:00.000Z");
const PELAKU = { nama: "Petugas A", userId: "u-1" };
const TX = {} as Tx;
const SUDAH_DAFTAR = [{ taskid: 3, waktu: new Date(KINI.getTime() - 60_000), kirim: "menunggu" }] as AntreanEntity["tasks"];

const antrean = (ubah: Partial<AntreanEntity> = {}): AntreanEntity =>
  ({
    id: "a-1",
    version: 3,
    status: "MenungguPoli",
    jenisPasien: "Lama",
    sumber: "Onsite",
    panggilanKe: 0,
    poliId: "poli",
    dokterId: "dokter",
    didaftarkanAt: null,
    tasks: SUDAH_DAFTAR,
    ...ubah,
  }) as AntreanEntity;

const antreanDal = { create: vi.fn(), findById: vi.fn(), ubah: vi.fn() };
const taskDal = { create: vi.fn(), lepasTertahan: vi.fn(), lewati: vi.fn() };
const riwayatDal = { create: vi.fn() };
const siaranDal = { siarkan: vi.fn() };
const mesin = makeMesinAntrean({ clock: fixedClock(KINI), antreanDal, taskDal, riwayatDal, siaranDal });

beforeEach(() => {
  vi.resetAllMocks();
  antreanDal.ubah.mockResolvedValue(true);
  antreanDal.findById.mockImplementation(async () => antrean({ version: 4 }));
});

describe("mesinAntrean", () => {
  it("menyimpan status, task, dan riwayat dalam satu langkah", async () => {
    await mesin.langkah(antrean(), "panggilPoli", PELAKU, TX);
    expect(antreanDal.ubah).toHaveBeenCalledWith(
      "a-1",
      3,
      expect.objectContaining({ status: "DipanggilPoli", panggilanKe: 1, dipanggilAt: KINI }),
      TX,
    );
    expect(taskDal.create).toHaveBeenCalledWith(
      [{ antreanId: "a-1", taskid: 4, waktu: KINI, kirim: "menunggu", jadwalAt: KINI }],
      TX,
    );
    expect(riwayatDal.create).toHaveBeenCalledWith(
      expect.objectContaining({ aksi: "panggilPoli", oleh: "Petugas A", olehUserId: "u-1" }),
      TX,
    );
    expect(siaranDal.siarkan).toHaveBeenCalledExactlyOnceWith(TX);
  });

  it("aksi yang tidak cocok dengan status tidak menulis apa pun", async () => {
    expect(await mesin.langkah(antrean({ status: "Selesai" }), "batal", PELAKU, TX)).toBeNull();
    await expect(mesin.langkahWajib(antrean({ status: "Selesai" }), "batal", PELAKU, TX)).rejects.toMatchObject({
      code: "FORBIDDEN_STATE",
    });
    expect(antreanDal.ubah).not.toHaveBeenCalled();
    expect(riwayatDal.create).not.toHaveBeenCalled();
  });

  it("perubahan data tanpa ganti status tetap memeriksa versi dan tercatat di riwayat", async () => {
    await mesin.perbarui(antrean(), "ubahPenjamin", { caraBayar: "BPJS" }, PELAKU, TX);
    expect(antreanDal.ubah).toHaveBeenCalledWith("a-1", 3, { caraBayar: "BPJS" }, TX);
    expect(taskDal.create).not.toHaveBeenCalled();
    expect(riwayatDal.create).toHaveBeenCalledWith(expect.objectContaining({ aksi: "ubahPenjamin", waktu: KINI }), TX);
  });

  it("versi basi ditolak sebelum task dan riwayat ditulis", async () => {
    antreanDal.ubah.mockResolvedValue(false);
    await expect(mesin.langkah(antrean(), "panggilPoli", PELAKU, TX)).rejects.toMatchObject({
      code: "CONFLICT_VERSION",
    });
    expect(taskDal.create).not.toHaveBeenCalled();
    expect(riwayatDal.create).not.toHaveBeenCalled();
    expect(siaranDal.siarkan).not.toHaveBeenCalled();
  });

  it("task yang tertahan dilepas begitu poli dan dokter terisi", async () => {
    const tertahan = antrean({
      status: "DilayaniAdmisi",
      jenisPasien: "Baru",
      poliId: null,
      dokterId: null,
      tasks: [{ taskid: 1, waktu: new Date(KINI.getTime() - 60_000), kirim: "tertahan" }] as AntreanEntity["tasks"],
    });
    await mesin.langkah(tertahan, "daftarPoli", PELAKU, TX, { patch: { poliId: "poli", dokterId: "dokter" } });
    expect(taskDal.lepasTertahan).toHaveBeenCalledWith("a-1", KINI, TX);
    expect(taskDal.create).toHaveBeenCalledWith(
      [expect.objectContaining({ taskid: 2, kirim: "menunggu" }), expect.objectContaining({ taskid: 3, kirim: "menunggu" })],
      TX,
    );
  });

  it("antrean yang belum dikenal BPJS dibatalkan tanpa mengirim apa pun", async () => {
    await mesin.langkah(antrean(), "batal", PELAKU, TX);
    expect(taskDal.lewati).toHaveBeenCalledWith("a-1", TX);
    expect(taskDal.create).toHaveBeenCalledWith([expect.objectContaining({ taskid: 99, kirim: "dilewati" })], TX);
  });

  it("antrean yang sudah terdaftar di BPJS mengirim task 99", async () => {
    await mesin.langkah(antrean({ didaftarkanAt: KINI }), "batal", PELAKU, TX);
    expect(taskDal.lewati).not.toHaveBeenCalled();
    expect(taskDal.create).toHaveBeenCalledWith([expect.objectContaining({ taskid: 99, kirim: "menunggu" })], TX);
  });
});
