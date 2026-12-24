import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/antrean/antreanDal", () => ({}));
vi.mock("@/lib/dal/antrean/riwayatDal", () => ({}));
vi.mock("@/lib/dal/antrean/siaranDal", () => ({}));
vi.mock("@/lib/dal/antrean/taskDal", () => ({}));

import type { AksiAntrean } from "@/lib/antrean/aturan/alur";
import { fixedClock } from "@/lib/core/clock";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import type { Tx } from "@/lib/db/prisma";
import { makeMesinAntrean, type OpsiLangkah } from "./mesinAntrean";

const KINI = new Date("2026-12-23T02:00:00.000Z");
const PELAKU = { nama: "Petugas A", userId: "u-1" };
const TX = {} as Tx;
const SUDAH_DAFTAR = [{ taskid: 3, waktu: new Date(KINI.getTime() - 60_000), kirim: "menunggu" }] as AntreanEntity["tasks"];

const antrean = (ubah: Partial<AntreanEntity> = {}): AntreanEntity =>
  ({
    id: "a-1",
    version: 3,
    tanggal: new Date("2026-12-23T00:00:00.000Z"),
    status: "MenungguPoli",
    jenisPasien: "Lama",
    sumber: "Onsite",
    caraBayar: "Umum",
    panggilanKe: 0,
    poli: { id: "poli", kodeBpjs: "INT" },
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

const melangkah = (
  awal: AntreanEntity,
  aksi: AksiAntrean,
  sesudah: Partial<AntreanEntity> = {},
  opsi?: OpsiLangkah,
) => {
  antreanDal.findById.mockResolvedValue({ ...awal, ...sesudah });
  return mesin.langkah(awal, aksi, PELAKU, TX, opsi);
};

beforeEach(() => {
  vi.resetAllMocks();
  antreanDal.ubah.mockResolvedValue(true);
});

describe("mesinAntrean", () => {
  it("menyimpan status, task, dan riwayat dalam satu langkah", async () => {
    await melangkah(antrean(), "panggilPoli");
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

  it("antrean hari sebelumnya: task dicatat di hari itu, riwayat dan jadwal kirim tetap waktu sebenarnya", async () => {
    const kemarin = antrean({ status: "Booked", tanggal: new Date("2026-12-22T00:00:00.000Z"), tasks: [] });
    await melangkah({ ...kemarin, didaftarkanAt: KINI }, "tidakHadir");
    expect(antreanDal.ubah.mock.calls[0][2]).toMatchObject({ status: "TidakHadir", statusAt: KINI });
    expect(taskDal.create.mock.calls[0][0]).toEqual([
      { antreanId: "a-1", taskid: 99, waktu: new Date("2026-12-22T16:59:00.000Z"), kirim: "menunggu", jadwalAt: KINI },
    ]);
    expect(riwayatDal.create.mock.calls[0][0]).toMatchObject({ aksi: "tidakHadir", waktu: KINI });
  });

  describe("waktu kejadian dari petugas", () => {
    const DITERIMA = new Date("2026-12-23T00:30:00.000Z");
    const dilayani = antrean({
      status: "DilayaniPoli",
      tasks: [{ taskid: 4, waktu: DITERIMA, kirim: "terkirim" }] as AntreanEntity["tasks"],
    });
    const waktuTask5 = async (waktu: Date) => {
      await melangkah(dilayani, "selesaiPoli", {}, { waktu });
      return taskDal.create.mock.calls[0][0][0].waktu;
    };

    it("dipakai untuk task, sedangkan status dan riwayat tetap waktu tombol ditekan", async () => {
      const keluar = new Date("2026-12-23T01:05:00.000Z");
      await expect(waktuTask5(keluar)).resolves.toEqual(keluar);
      expect(antreanDal.ubah.mock.calls[0][2]).toMatchObject({ statusAt: KINI });
      expect(riwayatDal.create.mock.calls[0][0]).toMatchObject({ waktu: KINI });
      expect(riwayatDal.create.mock.calls[0][0]).not.toHaveProperty("data");
    });

    it.each([
      ["sebelum task 4 → sesudah task 4", "2026-12-23T00:10:00.000Z", new Date(DITERIMA.getTime() + 1)],
      ["di masa depan → sekarang", "2026-12-23T05:00:00.000Z", KINI],
    ])("%s", async (_, waktu, hasil) => {
      await expect(waktuTask5(new Date(waktu))).resolves.toEqual(hasil);
    });
  });

  it("tanda dilewati bertahan sampai pasien dipanggil lagi", async () => {
    const waktuLewat = () => antreanDal.ubah.mock.lastCall?.[2].farmasiLewatAt;
    await melangkah(antrean({ status: "DipanggilFarmasi" }), "lewatiFarmasi");
    expect(waktuLewat()).toEqual(KINI);
    await melangkah(antrean({ status: "DilayaniFarmasi", farmasiLewatAt: KINI }), "panggilFarmasi");
    expect(waktuLewat()).toBeNull();
    await melangkah(antrean({ status: "DipanggilFarmasi" }), "lewatiTelaah");
    expect(waktuLewat()).toEqual(KINI);
    await melangkah(antrean({ status: "MenungguFarmasi", farmasiLewatAt: KINI }), "layaniFarmasi");
    expect(waktuLewat()).toBeUndefined();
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
      poli: null,
      dokterId: null,
      tasks: [{ taskid: 1, waktu: new Date(KINI.getTime() - 60_000), kirim: "tertahan" }] as AntreanEntity["tasks"],
    });
    await melangkah(tertahan, "daftarPoli", { poli: antrean().poli, dokterId: "dokter" });
    expect(taskDal.lepasTertahan).toHaveBeenCalledWith("a-1", KINI, TX);
    expect(taskDal.create).toHaveBeenCalledWith(
      [expect.objectContaining({ taskid: 2, kirim: "menunggu" }), expect.objectContaining({ taskid: 3, kirim: "menunggu" })],
      TX,
    );
  });

  it("poli tanpa kode BPJS: task yang tertahan dan task baru tidak dikirim", async () => {
    const tanpaKode = { id: "mcu", kodeBpjs: null } as AntreanEntity["poli"];
    await melangkah(antrean(), "panggilPoli", { poli: tanpaKode });
    expect(taskDal.lewati).toHaveBeenCalledWith("a-1", TX);
    expect(taskDal.create).toHaveBeenCalledWith([expect.objectContaining({ taskid: 4, kirim: "dilewati" })], TX);
  });

  it("antrean dimuat ulang hanya bila task-nya berubah", async () => {
    await melangkah(antrean({ status: "MenungguAdmisi", jenisPasien: "Baru" }), "panggilAdmisi");
    expect(antreanDal.findById).toHaveBeenCalledTimes(1);
    await melangkah(antrean(), "panggilPoli");
    expect(antreanDal.findById).toHaveBeenCalledTimes(3);
  });

  it("antrean yang belum dikenal BPJS dibatalkan tanpa mengirim apa pun", async () => {
    await melangkah(antrean(), "batal");
    expect(taskDal.lewati).toHaveBeenCalledWith("a-1", TX);
    expect(taskDal.create).toHaveBeenCalledWith([expect.objectContaining({ taskid: 99, kirim: "dilewati" })], TX);
  });

  it("antrean yang sudah terdaftar di BPJS mengirim task 99", async () => {
    await melangkah(antrean({ didaftarkanAt: KINI }), "batal");
    expect(taskDal.lewati).not.toHaveBeenCalled();
    expect(taskDal.create).toHaveBeenCalledWith([expect.objectContaining({ taskid: 99, kirim: "menunggu" })], TX);
  });
});
