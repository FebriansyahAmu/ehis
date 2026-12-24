import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  kunciByKodebooking: vi.fn(),
  findById: vi.fn(),
  nomorBerikut: vi.fn(),
  cariPasienPoli: vi.fn(),
  hitungDiDepanFarmasi: vi.fn(),
  listStatusByKunjungan: vi.fn(),
  listBerjalan: vi.fn(),
  listPosFarmasi: vi.fn(),
  batasiNama: vi.fn(),
  batasiIdentitasFarmasi: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/crypto/pii", () => ({ hashPii: (s: string) => s }));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({
  kunciByKodebooking: palsu.kunciByKodebooking,
  findById: palsu.findById,
  nomorBerikut: palsu.nomorBerikut,
  cariPasienPoli: palsu.cariPasienPoli,
  hitungDiDepanFarmasi: palsu.hitungDiDepanFarmasi,
}));
vi.mock("@/lib/dal/antrean/pengaturanDal", () => ({ listPosFarmasi: palsu.listPosFarmasi }));
vi.mock("@/lib/dal/resep/resepDal", () => ({
  listStatusByKunjungan: palsu.listStatusByKunjungan,
  listBerjalan: palsu.listBerjalan,
}));
vi.mock("@/lib/services/actorName", () => ({ namaTampilPegawai: (p: { namaLengkap: string }) => p.namaLengkap }));
vi.mock("./antreanMapper", () => ({ toAntreanDTO: (a: object) => a }));
vi.mock("./batasAnjungan", () => ({
  batasiAkunFarmasi: vi.fn(),
  batasiIdentitasFarmasi: palsu.batasiIdentitasFarmasi,
  batasiNama: palsu.batasiNama,
}));
vi.mock("./mesinAntrean", () => ({ mesinAntrean: {} }));
vi.mock("./pelaku", () => ({ pelakuDari: async () => ({ nama: "Anjungan farmasi", userId: "u-1" }) }));

import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import type { MesinAntrean } from "./mesinAntrean";
import { makeNomorFarmasiService } from "./nomorFarmasiService";

const KINI = new Date("2026-12-24T03:00:00.000Z");
const HARI_INI = new Date("2026-12-24T00:00:00.000Z");
const ACTOR = { userId: "u-1" } as Actor;
const mesin = { langkahWajib: vi.fn(), perbarui: vi.fn() };
const service = makeNomorFarmasiService({ clock: fixedClock(KINI), mesin: mesin as unknown as MesinAntrean });

const antrean = (ubah: Partial<AntreanEntity> = {}): AntreanEntity =>
  ({
    id: "a-1",
    kodebooking: "261224ABCDEF",
    tanggal: HARI_INI,
    status: "DilayaniPoli",
    awalan: "A",
    angka: 1,
    poliAwalan: "INT",
    poliAngka: 3,
    farmasiAngka: null,
    pasien: { nama: "Siti Aminah" },
    poli: { location: { nama: "Poli Penyakit Dalam" } },
    dokter: null,
    kunjungan: { id: "k-1" },
    ...ubah,
  }) as AntreanEntity;

const ambil = () => service.ambil({ kodebooking: "261224ABCDEF" }, ACTOR);
const langkah = () => mesin.langkahWajib.mock.calls.map((c) => c[1]);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.kunciByKodebooking.mockResolvedValue(antrean());
  palsu.findById.mockResolvedValue(antrean({ status: "MenungguFarmasi", farmasiAngka: 7 }));
  palsu.listStatusByKunjungan.mockResolvedValue(["Menunggu"]);
  palsu.listBerjalan.mockResolvedValue([{ status: "Menunggu", depoKode: "RJ", depoNama: "Depo Rawat Jalan" }]);
  palsu.listPosFarmasi.mockResolvedValue([]);
  palsu.nomorBerikut.mockResolvedValue(7);
  palsu.hitungDiDepanFarmasi.mockResolvedValue(2);
  mesin.langkahWajib.mockImplementation(async (a: AntreanEntity, aksi: string) => ({
    ...a,
    status: aksi === "keFarmasi" ? "MenungguFarmasi" : "DilayaniFarmasi",
  }));
});

describe("mengambil nomor farmasi", () => {
  it("resep sudah dipesan → pasien masuk farmasi dan mendapat nomor FA hari itu", async () => {
    await expect(ambil()).resolves.toMatchObject({ nomor: "FA-007", nama: "Siti A.", diDepan: 2, sudahAda: false });
    expect(langkah()).toEqual(["keFarmasi"]);
    expect(palsu.nomorBerikut).toHaveBeenCalledWith(HARI_INI, "FA", {});
    expect(mesin.perbarui.mock.calls[0].slice(1, 3)).toEqual(["ambilNomorFarmasi", { farmasiAngka: 7 }]);
  });

  it("resep yang sudah ditelaah langsung siap dipanggil", async () => {
    palsu.listStatusByKunjungan.mockResolvedValue(["Ditelaah"]);
    await ambil();
    expect(langkah()).toEqual(["keFarmasi", "layaniFarmasi"]);
  });

  it("kunjungan yang sudah diselesaikan di poli hanya diberi nomor", async () => {
    palsu.kunciByKodebooking.mockResolvedValue(antrean({ status: "MenungguFarmasi" }));
    await ambil();
    expect(langkah()).toEqual([]);
    expect(palsu.nomorBerikut).toHaveBeenCalledTimes(1);
  });

  it("kode yang dimasukkan dua kali mengembalikan nomor yang sama", async () => {
    palsu.kunciByKodebooking.mockResolvedValue(antrean({ status: "DipanggilFarmasi", farmasiAngka: 4 }));
    await expect(ambil()).resolves.toMatchObject({ nomor: "FA-004", status: "DipanggilFarmasi", sudahAda: true });
    expect(palsu.nomorBerikut).not.toHaveBeenCalled();
  });

  it.each<[string, Partial<AntreanEntity>, string[], string]>([
    ["belum ada resep", {}, [], "Belum ada resep"],
    ["resepnya dibatalkan", {}, ["Dibatalkan"], "Belum ada resep"],
    ["masih menunggu di poli", { status: "MenungguPoli" }, ["Menunggu"], "Selesaikan pemeriksaan"],
    ["kode booking hari lain", { tanggal: new Date("2026-12-23T00:00:00.000Z") }, ["Menunggu"], "23 Desember 2026"],
    ["obat sudah diserahkan", { status: "Selesai" }, ["Selesai"], "sudah diserahkan"],
    ["belum didaftarkan ke kunjungan", { status: "MenungguAdmisi", kunjungan: null }, [], "Selesaikan pemeriksaan"],
  ])("ditolak bila %s", async (_, ubah, resep, pesan) => {
    palsu.kunciByKodebooking.mockResolvedValue(antrean(ubah));
    palsu.listStatusByKunjungan.mockResolvedValue(resep);
    await expect(ambil()).rejects.toMatchObject({ code: "FORBIDDEN_STATE", message: expect.stringContaining(pesan) });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
    expect(palsu.nomorBerikut).not.toHaveBeenCalled();
  });

  it("jumlah di depan hanya menghitung depo yang satu urutan dengan resepnya", async () => {
    palsu.listPosFarmasi.mockResolvedValue([
      { id: "pos-1", depo: ["RJ"] },
      { id: "pos-2", depo: ["PUSAT"] },
    ]);
    await ambil();
    expect(palsu.hitungDiDepanFarmasi).toHaveBeenCalledWith(expect.objectContaining({ farmasiAngka: 7 }), ["RJ"]);
  });

  it("kode yang tidak dikenal ditolak", async () => {
    palsu.kunciByKodebooking.mockResolvedValue(null);
    await expect(ambil()).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("mencari pasien", () => {
  const cari = () => service.cari({ jenis: "nama", nama: "Siti  Aminah", tanggalLahir: "1968-03-12" }, ACTOR);

  it("nama dan tanggal lahir dicocokkan dengan kunjungan hari ini, hasilnya bernama samar", async () => {
    palsu.cariPasienPoli.mockResolvedValue([antrean()]);
    await expect(cari()).resolves.toEqual([
      { kodebooking: "261224ABCDEF", nama: "Siti A.", poli: "Poli Penyakit Dalam", dokter: null },
    ]);
    expect(palsu.cariPasienPoli.mock.calls[0][0]).toMatchObject({
      tanggal: HARI_INI,
      pasien: { kataNama: ["siti", "aminah"] },
      tanggalLahir: new Date("1968-03-12T00:00:00.000Z"),
    });
    expect(palsu.batasiNama).toHaveBeenCalledWith("siti aminah");
  });

  it("nomor rekam medis dan tanggal lahir mencari pasien yang sama tanpa mengetik nama", async () => {
    const dengan = (jenis: "noRm" | "nik", nomor: string) =>
      service.cari({ jenis, nomor, tanggalLahir: "1968-03-12" }, ACTOR);
    palsu.cariPasienPoli.mockResolvedValue([antrean()]);
    await expect(dengan("noRm", "26120007")).resolves.toMatchObject([{ kodebooking: "261224ABCDEF" }]);
    await dengan("nik", "3201010101010001");
    expect(palsu.cariPasienPoli.mock.calls.map(([s]) => s.pasien)).toEqual([
      { noRm: "26120007" },
      { nikHash: "3201010101010001" },
    ]);
    expect(palsu.batasiIdentitasFarmasi).toHaveBeenCalledWith("noRm:26120007");
    palsu.cariPasienPoli.mockResolvedValue([]);
    await expect(dengan("noRm", "26120007")).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: expect.stringContaining("Nomor dan tanggal lahir"),
    });
  });

  it("hanya kunjungan yang bisa mengambil nomor yang ditawarkan", async () => {
    palsu.cariPasienPoli.mockResolvedValue([antrean(), antrean({ id: "a-2", kodebooking: "B", kunjungan: { id: "k-2" } as never })]);
    palsu.listStatusByKunjungan.mockImplementation(async (id: string) => (id === "k-2" ? ["Menunggu"] : []));
    expect((await cari()).map((k) => k.kodebooking)).toEqual(["B"]);
  });

  it("kunjungannya ada tetapi resepnya belum → alasannya disebut", async () => {
    palsu.cariPasienPoli.mockResolvedValue([antrean()]);
    palsu.listStatusByKunjungan.mockResolvedValue([]);
    await expect(cari()).rejects.toMatchObject({ code: "FORBIDDEN_STATE", message: expect.stringContaining("Belum ada resep") });
  });

  it("tidak ada yang cocok → tidak membocorkan bagian mana yang salah", async () => {
    palsu.cariPasienPoli.mockResolvedValue([]);
    await expect(cari()).rejects.toMatchObject({ code: "NOT_FOUND", message: expect.stringContaining("Nama dan tanggal lahir") });
  });
});
