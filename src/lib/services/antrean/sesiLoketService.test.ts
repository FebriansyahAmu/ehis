import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findLoket: vi.fn(),
  findTerbukaLoket: vi.fn(),
  findTerbukaPetugas: vi.fn(),
  findById: vi.fn(),
  listLoketPos: vi.fn(),
  listKodeDepoPos: vi.fn(),
  listBerjalan: vi.fn(),
  listSiapDipanggil: vi.fn(),
  hitungSiapDipanggil: vi.fn(),
  findAntrean: vi.fn(),
  create: vi.fn(),
  tutup: vi.fn(),
  catat: vi.fn(),
  listTerbuka: vi.fn(),
  listDiLoket: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({
  listSiapDipanggil: palsu.listSiapDipanggil,
  hitungSiapDipanggil: palsu.hitungSiapDipanggil,
  findById: palsu.findAntrean,
}));
vi.mock("@/lib/dal/antrean/pengaturanDal", () => ({
  findLoket: palsu.findLoket,
  listLoketPos: palsu.listLoketPos,
  listKodeDepoPos: palsu.listKodeDepoPos,
}));
vi.mock("@/lib/dal/resep/resepDal", () => ({ listBerjalan: palsu.listBerjalan }));
vi.mock("@/lib/dal/antrean/riwayatDal", () => ({ create: palsu.catat, listDiLoket: palsu.listDiLoket }));
vi.mock("@/lib/dal/antrean/sesiLoketDal", () => ({
  findTerbukaLoket: palsu.findTerbukaLoket,
  findTerbukaPetugas: palsu.findTerbukaPetugas,
  findById: palsu.findById,
  create: palsu.create,
  tutup: palsu.tutup,
  listTerbuka: palsu.listTerbuka,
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
const mesin = { langkah: vi.fn(), langkahWajib: vi.fn() };
const DEPS = { clock: fixedClock(KINI), mesin: mesin as unknown as MesinAntrean };
const service = makeSesiLoketService("Admisi", DEPS);
const farmasi = makeSesiLoketService("Farmasi", DEPS);

const sesi = (dibukaAt: Date, layanan = "Admisi") => ({
  id: "s-1",
  loketId: "l-1",
  petugas: "Petugas A",
  petugasUserId: "u-1",
  jenisPasien: "Semua",
  dibukaAt,
  ditutupAt: null,
  loket: { id: "l-1", nama: "Loket 1", huruf: "A", posId: "pos-1", pos: { nama: "Pos 1", layanan } },
});

const buka = () => service.buka({ loketId: "l-1", jenisPasien: "Semua" }, ACTOR);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.findLoket.mockResolvedValue({ id: "l-1", pos: { layanan: "Admisi" } });
  palsu.findTerbukaLoket.mockResolvedValue(null);
  palsu.findTerbukaPetugas.mockResolvedValue(null);
  palsu.listKodeDepoPos.mockResolvedValue([]);
  palsu.listBerjalan.mockResolvedValue([]);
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

  it("loket pendaftaran tidak bisa dibuka sebagai loket farmasi, dan sebaliknya", async () => {
    await expect(farmasi.buka({ loketId: "l-1", jenisPasien: "Semua" }, ACTOR)).rejects.toMatchObject({ code: "NOT_FOUND" });
    palsu.findLoket.mockResolvedValue({ id: "l-1", pos: { layanan: "Farmasi" } });
    await expect(buka()).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(palsu.create).not.toHaveBeenCalled();
  });

  it("loket farmasi melayani semua jenis pasien", async () => {
    palsu.findLoket.mockResolvedValue({ id: "l-1", pos: { layanan: "Farmasi" } });
    await farmasi.buka({ loketId: "l-1", jenisPasien: "Baru" }, ACTOR);
    expect(palsu.create.mock.calls[0][0]).toMatchObject({ jenisPasien: "Semua" });
  });

  it("menutup sesi kemarin yang tertinggal lalu membuka yang baru", async () => {
    palsu.findTerbukaLoket.mockResolvedValue(sesi(KEMARIN));
    await expect(buka()).resolves.toMatchObject({ petugas: "Petugas B", milikSaya: true });
    expect(palsu.tutup).toHaveBeenCalledWith("s-1", KINI, expect.anything());
    expect(palsu.catat.mock.calls.map(([c]) => c.aksi)).toEqual(["tutupLoket", "bukaLoket"]);
  });
});

describe("daftar dan riwayat", () => {
  it("hanya memuat sesi yang dibuka sejak awal hari di zona waktu rumah sakit", async () => {
    palsu.listTerbuka.mockResolvedValue([{ ...sesi(KINI), petugasUserId: "u-2" }]);
    await expect(service.list(ACTOR)).resolves.toMatchObject([{ id: "s-1", milikSaya: true }]);
    expect(palsu.listTerbuka).toHaveBeenCalledWith("Admisi", new Date("2026-12-22T17:00:00.000Z"));
  });

  it("riwayat dibatasi ke loket dan jam sesinya", async () => {
    palsu.findById.mockResolvedValue({ ...sesi(KEMARIN), ditutupAt: KINI });
    palsu.listDiLoket.mockResolvedValue([
      { id: "r-2", aksi: "panggilAdmisi", keterangan: null, oleh: "Petugas A", waktu: KINI, antrean: { awalan: "A", angka: 3 } },
      { id: "r-1", aksi: "bukaLoket", keterangan: null, oleh: "Petugas A", waktu: KEMARIN, antrean: null },
    ]);
    const riwayat = await service.riwayat("s-1");
    expect(riwayat.map((r) => [r.aksi, r.nomor])).toEqual([
      ["panggilAdmisi", "A-03"],
      ["bukaLoket", null],
    ]);
    expect(palsu.listDiLoket.mock.calls[0][0]).toMatchObject({ loketId: "l-1", sejak: KEMARIN, sampai: KINI });
  });

  it("sesi loket layanan lain dianggap tidak ada", async () => {
    palsu.findById.mockResolvedValue(sesi(KINI));
    await expect(farmasi.riwayat("s-1")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(farmasi.tutup("s-1", ACTOR)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(farmasi.panggilBerikutnya("s-1", ACTOR)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(palsu.tutup).not.toHaveBeenCalled();
  });
});

describe("jumlah menunggu", () => {
  const TANPA_LOKET = { loket: null, jumlah: 0 };
  beforeEach(() => palsu.hitungSiapDipanggil.mockResolvedValue(4));

  it("menghitung pasien di loket yang dibuka petugas ini, sesuai jenis pasiennya", async () => {
    palsu.findTerbukaPetugas.mockResolvedValue({ ...sesi(KINI), jenisPasien: "Baru" });
    await expect(service.menunggu(ACTOR)).resolves.toEqual({ loket: "Loket 1", jumlah: 4 });
    expect(palsu.findTerbukaPetugas).toHaveBeenCalledWith("u-2");
    expect(palsu.hitungSiapDipanggil).toHaveBeenCalledWith({
      layanan: "Admisi",
      tanggal: new Date("2026-12-23T00:00:00.000Z"),
      loketIds: ["l-1"],
      depoKode: undefined,
      jenisPasien: "Baru",
    });
  });

  it("loket farmasi menghitung obat di depo yang dilayani posnya", async () => {
    palsu.listKodeDepoPos.mockResolvedValue(["RJ"]);
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI, "Farmasi"));
    await expect(farmasi.menunggu(ACTOR)).resolves.toMatchObject({ jumlah: 4 });
    expect(palsu.hitungSiapDipanggil.mock.calls[0][0]).toMatchObject({ layanan: "Farmasi", depoKode: ["RJ"] });
  });

  it.each([
    ["belum membuka loket", null],
    ["sesi kemarin belum ditutup", sesi(KEMARIN)],
    ["yang dibuka loket farmasi", sesi(KINI, "Farmasi")],
  ])("tidak menghitung bila %s", async (_, terbuka) => {
    palsu.findTerbukaPetugas.mockResolvedValue(terbuka);
    await expect(service.menunggu(ACTOR)).resolves.toEqual(TANPA_LOKET);
    expect(palsu.hitungSiapDipanggil).not.toHaveBeenCalled();
  });
});

describe("panggil berikutnya", () => {
  const milikSendiri = (dibukaAt: Date, layanan?: string) => ({ ...sesi(dibukaAt, layanan), petugasUserId: "u-2" });
  const panggil = () => service.panggilBerikutnya("s-1", ACTOR);

  beforeEach(() => {
    palsu.listLoketPos.mockResolvedValue([
      { id: "l-1", nama: "Loket 1" },
      { id: "l-2", nama: "Loket 2" },
    ]);
    palsu.listSiapDipanggil.mockResolvedValue([]);
    mesin.langkah.mockImplementation(async (a: object) => a);
  });

  it("menolak sesi yang dibuka hari sebelumnya", async () => {
    palsu.findById.mockResolvedValue(milikSendiri(KEMARIN));
    await expect(panggil()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(palsu.listSiapDipanggil).not.toHaveBeenCalled();
  });

  it("antrean sendiri habis → membantu loket lain di pos yang sama", async () => {
    palsu.findById.mockResolvedValue(milikSendiri(KINI));
    palsu.listSiapDipanggil.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "a-1", loketId: "l-2" }]);
    await expect(panggil()).resolves.toMatchObject({ antrean: { id: "a-1" }, membantuLoket: "Loket 2" });
  });

  it("nomor yang baru saja diambil petugas lain dilewati", async () => {
    palsu.findById.mockResolvedValue(milikSendiri(KINI));
    palsu.listSiapDipanggil.mockResolvedValueOnce([
      { id: "a-1", loketId: "l-1" },
      { id: "a-2", loketId: "l-1" },
    ]);
    mesin.langkah.mockRejectedValueOnce(Errors.conflictVersion());
    await expect(panggil()).resolves.toMatchObject({ antrean: { id: "a-2" }, membantuLoket: null });
  });

  it("pendaftaran mencari per loket di posnya, farmasi satu urutan untuk obat di depo yang dilayani posnya", async () => {
    const dicari = () => palsu.listSiapDipanggil.mock.calls.map(([s]) => [s.layanan, s.loketIds, s.depoKode]);
    palsu.listKodeDepoPos.mockResolvedValue(["RJ"]);
    palsu.findById.mockResolvedValue(milikSendiri(KINI));
    await expect(panggil()).rejects.toMatchObject({ code: "NOT_FOUND", message: expect.stringContaining("menunggu") });
    expect(dicari()).toEqual([["Admisi", ["l-1"], undefined], ["Admisi", ["l-2"], undefined]]);

    palsu.listSiapDipanggil.mockClear();
    palsu.findById.mockResolvedValue(milikSendiri(KINI, "Farmasi"));
    await expect(farmasi.panggilBerikutnya("s-1", ACTOR)).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: expect.stringContaining("obat"),
    });
    expect(dicari()).toEqual([["Farmasi", undefined, ["RJ"]]]);
  });

  it("farmasi memanggil ke loketnya sendiri tanpa menyebut loket pendaftaran pasiennya", async () => {
    palsu.findById.mockResolvedValue(milikSendiri(KINI, "Farmasi"));
    palsu.listSiapDipanggil.mockResolvedValueOnce([{ id: "a-1", loketId: "l-2" }]);
    await expect(farmasi.panggilBerikutnya("s-1", ACTOR)).resolves.toMatchObject({ membantuLoket: null });
    expect(mesin.langkah.mock.calls[0].slice(1)).toEqual([
      "panggilFarmasi",
      expect.anything(),
      expect.anything(),
      { loketId: "l-1" },
    ]);
  });
});

describe("panggil pasien tertentu", () => {
  const ANTREAN = { id: "a-1", version: 3, tanggal: new Date("2026-12-23T00:00:00.000Z") };
  const panggil = () => farmasi.panggilPasien("a-1", { expectedVersion: 3 }, ACTOR);

  beforeEach(() => {
    palsu.findAntrean.mockResolvedValue(ANTREAN);
    mesin.langkahWajib.mockImplementation(async (a: object) => a);
  });

  it("dipanggil ke loket farmasi yang dibuka petugasnya", async () => {
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI, "Farmasi"));
    await panggil();
    expect(mesin.langkahWajib.mock.calls[0][1]).toBe("panggilFarmasi");
    expect(mesin.langkahWajib.mock.calls[0][4]).toEqual({ loketId: "l-1" });
  });

  it.each([
    ["belum membuka loket", null],
    ["sedang membuka loket pendaftaran", sesi(KINI)],
    ["loketnya dari hari sebelumnya", sesi(KEMARIN, "Farmasi")],
  ])("ditolak bila petugas %s", async (_, terbuka) => {
    palsu.findTerbukaPetugas.mockResolvedValue(terbuka);
    await expect(panggil()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it.each(["Ditelaah", "Diterima"])("resep %s milik depo lain dipanggil dari loket depo itu", async (status) => {
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI, "Farmasi"));
    palsu.findAntrean.mockResolvedValue({ ...ANTREAN, farmasiAngka: 5, kunjungan: { id: "k-1" } });
    palsu.listKodeDepoPos.mockResolvedValue(["RJ"]);
    palsu.listBerjalan.mockResolvedValue([{ status, depoKode: "PUSAT", depoNama: "Farmasi Pusat" }]);
    await expect(panggil()).rejects.toMatchObject({
      code: "FORBIDDEN_STATE",
      message: expect.stringContaining("Farmasi Pusat"),
    });
    palsu.listBerjalan.mockResolvedValue([{ status, depoKode: "RJ", depoNama: "Depo Rawat Jalan" }]);
    await expect(panggil()).resolves.toMatchObject({ id: "a-1" });
  });

  it("ditolak bila pasien belum mengambil nomor", async () => {
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI, "Farmasi"));
    palsu.findAntrean.mockResolvedValue({ ...ANTREAN, farmasiAngka: null });
    await expect(panggil()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it("antrean hari lain tidak bisa dipanggil", async () => {
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI, "Farmasi"));
    palsu.findAntrean.mockResolvedValue({ ...ANTREAN, tanggal: new Date("2026-12-24T00:00:00.000Z") });
    await expect(panggil()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it("menolak versi yang sudah basi", async () => {
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI, "Farmasi"));
    palsu.findAntrean.mockResolvedValue({ ...ANTREAN, version: 4 });
    await expect(panggil()).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
  });
});

describe("lewati pasien yang tidak hadir", () => {
  const lewati = () => farmasi.lewati("a-1", { expectedVersion: 3 }, ACTOR);

  const dipanggilDari = (id: string) =>
    palsu.findAntrean.mockResolvedValue({ id: "a-1", version: 3, riwayat: [{ loket: { id } }], kunjungan: { id: "k-1" } });

  beforeEach(() => {
    dipanggilDari("l-1");
    mesin.langkahWajib.mockImplementation(async (a: object) => a);
  });

  it("pasien yang dipanggil loket lain tidak bisa dilewati", async () => {
    dipanggilDari("l-2");
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI, "Farmasi"));
    await expect(lewati()).rejects.toMatchObject({ message: expect.stringContaining("loket lain") });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it.each([
    ["Ditelaah", "siap dipanggil", "lewatiFarmasi"],
    ["Diterima", "menunggu telaah", "lewatiTelaah"],
  ])("resep %s → kembali %s, dicatat bersama loketnya", async (status, _, aksi) => {
    palsu.findTerbukaPetugas.mockResolvedValue(sesi(KINI, "Farmasi"));
    palsu.listBerjalan.mockResolvedValue([{ status, depoKode: null, depoNama: "Farmasi" }]);
    await lewati();
    expect(mesin.langkahWajib.mock.calls[0][1]).toBe(aksi);
    expect(mesin.langkahWajib.mock.calls[0][4]).toEqual({ loketId: "l-1" });
  });

  it("hanya dari loket farmasi yang sedang dibuka petugasnya", async () => {
    await expect(lewati()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });
});
