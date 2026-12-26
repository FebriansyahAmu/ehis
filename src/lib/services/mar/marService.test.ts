import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  kunjungan: vi.fn(),
  resep: vi.fn(),
  listEntries: vi.fn(),
  entriTerakhir: vi.fn(),
  createEntry: vi.fn(),
  petugas: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: palsu.kunjungan, kunci: async () => {} }));
vi.mock("@/lib/dal/mar/marDal", () => palsu);
vi.mock("@/lib/dal/resep/resepDal", () => ({ listUntukMar: palsu.resep }));
vi.mock("@/lib/dal/petugasKedua/petugasKeduaDal", () => ({ findAktif: palsu.petugas, listAktif: vi.fn() }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Rina", namaTampilPegawai: (p: { nama: string }) => p.nama }));

import type { Actor } from "@/lib/auth/actor";
import type { MarEntryInput } from "@/lib/schemas/mar/mar";
import { parseClientDateTime, rsJamDinding } from "@/lib/time/rsTime";
import { makeMarService } from "./marService";

const pukul = (jam: string) => parseClientDateTime(`2026-12-26T${jam}`) as Date;
const PERAWAT = { userId: "u-1", pegawaiId: "p-1" } as unknown as Actor;
const obat = (ubahan: object = {}) => ({
  id: "i-1", kodeObat: "OB-1", namaObat: "Furosemid", dosis: "20 mg", rute: "IV", signa: "3×1", isHAM: false, durasiHari: 3,
  dihentikanAt: null, dihentikanOleh: null, alasanHenti: null, catatanHenti: null, ...ubahan,
});
const resep = (ubahan: object = {}, item: object = {}) => ({
  id: "r-1", status: "Selesai", createdAt: pukul("06:00"), updatedAt: pukul("07:00"), telaahs: [], dispensings: [{ createdAt: pukul("07:00") }],
  items: [obat(item)], ...ubahan,
});
const PAGI: MarEntryInput = {
  resepItemId: "i-1", tanggal: "2026-12-26", shift: "Pagi", jadwal: "08:00", status: "Diberikan", waktuPemberian: "08:05",
};

const layanan = makeMarService({ clock: { now: () => pukul("10:00") } });
const catat = (ubahan: Partial<MarEntryInput> = {}) => layanan.addEntry("k-1", { ...PAGI, ...ubahan }, PERAWAT, "m-1");
const tersimpan = () => palsu.createEntry.mock.calls[0]?.[0];

beforeEach(() => {
  vi.resetAllMocks();
  palsu.kunjungan.mockResolvedValue({ id: "k-1", ruanganId: "ruang-1" });
  palsu.entriTerakhir.mockResolvedValue(null);
  palsu.listEntries.mockResolvedValue([]);
  palsu.createEntry.mockImplementation(async (d: object) => d);
  palsu.petugas.mockImplementation(async (id: string) => (id === "p-2" ? { id, nama: "Ns. Dewi" } : null));
});

describe("obat yang belum diserahkan Farmasi", () => {
  it("wajib menyebut asal obatnya, dan asalnya tersimpan", async () => {
    palsu.resep.mockResolvedValue([resep({ status: "Diterima", dispensings: [] })]);
    await expect(catat()).rejects.toThrow("belum diserahkan Farmasi");
    await catat({ sumberObat: "TroliEmergensi" });
    expect(tersimpan()).toMatchObject({ sumberObat: "TroliEmergensi", status: "Diberikan" });
  });

  it("tidak ditanya bila sudah diserahkan atau obatnya tidak diberikan", async () => {
    palsu.resep.mockResolvedValue([resep()]);
    await catat();
    expect(tersimpan()).toMatchObject({ sumberObat: null });

    palsu.resep.mockResolvedValue([resep({ status: "Diterima", dispensings: [] })]);
    await expect(catat({ status: "TidakTersedia", waktuPemberian: undefined })).resolves.toMatchObject({ status: "TidakTersedia" });
  });
});

describe("verifikator kedua obat High Alert", () => {
  beforeEach(() => palsu.resep.mockResolvedValue([resep({}, { isHAM: true })]));

  it("wajib dipilih, harus orang lain, dan harus petugas aktif", async () => {
    await expect(catat()).rejects.toThrow("wajib dipilih");
    await expect(catat({ verifikatorId: "p-1" })).rejects.toThrow("orang yang berbeda");
    await expect(catat({ verifikatorId: "p-9" })).rejects.toThrow("tidak ada di daftar petugas aktif");
    expect(palsu.createEntry).not.toHaveBeenCalled();
  });

  it("namanya diambil server dari data pegawai", async () => {
    await catat({ verifikatorId: "p-2" });
    expect(tersimpan()).toMatchObject({ perawat: "Ns. Rina", perawat2: "Ns. Dewi", perawat2PegawaiId: "p-2" });
  });

  it("tidak diperlukan bila obatnya ditunda", async () => {
    await expect(catat({ status: "Ditunda", waktuPemberian: undefined })).resolves.toMatchObject({ status: "Ditunda" });
  });
});

describe("obat yang berakhir", () => {
  const henti = { dihentikanAt: pukul("08:30"), dihentikanOleh: "dr. Sari", alasanHenti: "Alergi", catatanHenti: "ruam" };

  it("pemberian sesudah dihentikan wajib disertai kejadiannya, yang sebelumnya tidak", async () => {
    palsu.resep.mockResolvedValue([resep({}, henti)]);
    await expect(catat({ waktuPemberian: "09:00" })).rejects.toThrow("berakhir pukul 08:30");
    await expect(catat({ waktuPemberian: "09:00", catatan: "Dokter sudah dikabari" })).resolves.toMatchObject({ waktuPemberian: "09:00" });
    await expect(catat({ waktuPemberian: "08:20" })).resolves.toMatchObject({ waktuPemberian: "08:20" });
  });

  it("catatan diberikan yang keliru tetap bisa dibetulkan sesudah obatnya dihentikan", async () => {
    palsu.resep.mockResolvedValue([resep({}, { ...henti, dihentikanAt: pukul("07:50") })]);
    const ditunda = { status: "Ditunda", waktuPemberian: undefined } as const;
    await expect(catat(ditunda)).rejects.toThrow("tidak perlu dicatat");
    palsu.entriTerakhir.mockResolvedValue({ ...PAGI, id: "m-0", perawat: "Ns. Dewi" });
    await expect(catat(ditunda)).rejects.toThrow("sudah dicatat oleh Ns. Dewi");
    await expect(catat({ ...ditunda, menggantikan: "m-0" })).resolves.toMatchObject({ status: "Ditunda" });
  });

  it("MAR menyebut siapa yang menghentikan dan alasannya", async () => {
    palsu.resep.mockResolvedValue([resep({}, henti)]);
    const { items } = await layanan.get("k-1", PERAWAT);
    expect(items[0].akhir).toEqual({ pada: rsJamDinding(pukul("08:30")), sebab: "Dihentikan", oleh: "dr. Sari", alasan: "Alergi, ruam" });
  });

  it("resep yang dikembalikan Farmasi memakai jam dan alasan telaahnya", async () => {
    const telaah = { hasil: "Dikembalikan", createdAt: pukul("08:45"), apoteker: "Apt. Lia", alasanKembali: "Dosis melebihi batas" };
    palsu.resep.mockResolvedValue([resep({ status: "Dikembalikan", dispensings: [], telaahs: [telaah] })]);
    const { items } = await layanan.get("k-1", PERAWAT);
    expect(items[0].akhir).toMatchObject({ sebab: "Dikembalikan", oleh: "Apt. Lia", alasan: "Dosis melebihi batas" });
    expect(items[0].diserahkan).toBeUndefined();

    palsu.resep.mockResolvedValue([resep({ status: "Dibatalkan", dispensings: [], telaahs: [telaah] })]);
    palsu.listEntries.mockResolvedValue([{ ...PAGI, id: "m-0", perawat: "Ns. Rina", perawat2: "", catatan: "" }]);
    expect((await layanan.get("k-1", PERAWAT)).items[0].akhir).toEqual(items[0].akhir);
  });

  it("resep yang dibatalkan hanya tampil bila pernah dicatat", async () => {
    palsu.resep.mockResolvedValue([resep({ status: "Dibatalkan", dispensings: [] })]);
    expect((await layanan.get("k-1", PERAWAT)).items).toEqual([]);
    palsu.listEntries.mockResolvedValue([{ ...PAGI, id: "m-0", perawat: "Ns. Rina", perawat2: "", catatan: "" }]);
    expect((await layanan.get("k-1", PERAWAT)).items).toHaveLength(1);
  });
});

describe("catatan yang sudah ada", () => {
  it("kiriman ulang dijawab dengan catatan yang sama, catatan lain harus disebut", async () => {
    palsu.resep.mockResolvedValue([resep()]);
    palsu.entriTerakhir.mockResolvedValue({ ...PAGI, id: "m-1", perawat: "Ns. Rina" });
    await expect(catat()).resolves.toMatchObject({ id: "m-1" });
    expect(palsu.createEntry).not.toHaveBeenCalled();

    palsu.entriTerakhir.mockResolvedValue({ ...PAGI, id: "m-0", perawat: "Ns. Dewi" });
    await expect(catat()).rejects.toThrow("sudah dicatat oleh Ns. Dewi");
    await catat({ menggantikan: "m-0" });
    expect(palsu.createEntry).toHaveBeenCalledOnce();
  });
});
