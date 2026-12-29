import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/master/wilayahDal", () => ({}));

import { CariWilayahQuery, IsiWilayahQuery } from "@/lib/schemas/master/wilayah";
import { jalurKode, tingkatKode } from "@/lib/master/wilayah/kode";
import { makeWilayahService, type WilayahDal } from "./wilayahService";

const dal = { list: vi.fn(), findByKodes: vi.fn(), hitungAnak: vi.fn(), hitungTurunan: vi.fn(), cari: vi.fn() };
const layanan = makeWilayahService({ dal: dal as unknown as WilayahDal });

const NAMA: Record<string, string> = { 36: "Banten", "36.73": "Kota Serang", "36.73.01": "Serang", "36.73.01.1001": "Serang" };
const wilayah = (kode: string) => ({ kode, nama: NAMA[kode], level: tingkatKode(kode), parentKode: jalurKode(kode).at(-2) ?? null, kodeFlat: kode.replaceAll(".", "") });

beforeEach(() => {
  vi.resetAllMocks();
  dal.findByKodes.mockImplementation(async (kode: string[]) => kode.filter((k) => NAMA[k]).map(wilayah));
  dal.hitungTurunan.mockResolvedValue([]);
  dal.hitungAnak.mockResolvedValue(new Map());
});

describe("isi wilayah", () => {
  it("membawa jumlah wilayah di bawah tiap anak", async () => {
    dal.list.mockResolvedValue([wilayah("36.73")]);
    dal.hitungAnak.mockResolvedValue(new Map([["36.73", 6]]));
    dal.hitungTurunan.mockResolvedValue([{ level: 2, jumlah: 8 }, { level: 3, jumlah: 155 }]);
    expect(await layanan.isi({ induk: "36" })).toEqual({ anak: [{ ...wilayah("36.73"), jumlahAnak: 6 }], jumlah: { 2: 8, 3: 155 } });
    expect(dal.list).toHaveBeenCalledWith(expect.objectContaining({ parentKode: "36", level: undefined }));
  });

  it("memuat provinsi bila induknya tidak disebut, dan tidak menghitung anak desa", async () => {
    dal.list.mockResolvedValue([wilayah("36")]);
    await layanan.isi({});
    expect(dal.list).toHaveBeenCalledWith(expect.objectContaining({ level: 1 }));
    expect(dal.hitungAnak).toHaveBeenCalledWith(["36"]);

    dal.hitungAnak.mockClear();
    dal.list.mockResolvedValue([wilayah("36.73.01.1001")]);
    const { anak } = await layanan.isi({ induk: "36.73.01" });
    expect(anak[0].jumlahAnak).toBe(0);
    expect(dal.hitungAnak).not.toHaveBeenCalled();
  });

  it("menolak induk yang tidak ada", async () => {
    dal.list.mockResolvedValue([]);
    await expect(layanan.isi({ induk: "99.99" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(layanan.isi({ induk: "36.73" })).resolves.toMatchObject({ anak: [] });
  });
});

describe("cari wilayah", () => {
  const baris = (kode: string, jumlah: number) => ({ ...wilayah(kode), jumlah });

  it("menyertakan jalur dari yang terdekat", async () => {
    dal.cari.mockResolvedValue([baris("36.73", 2), baris("36.73.01.1001", 37)]);
    const { hasil, jumlah } = await layanan.cari({ q: "Kota Serang" });
    expect(hasil.map((h) => h.jalur)).toEqual([["Banten"], ["Serang", "Kota Serang", "Banten"]]);
    expect(hasil[0]).not.toHaveProperty("jumlah");
    expect(jumlah).toEqual({ 2: 2, 4: 37 });
    expect(dal.cari).toHaveBeenCalledWith({ syarat: { jenis: "nama", kata: "kota serang" }, di: undefined, tingkat: undefined, batas: 8 });
  });

  it("satu tingkat menampilkan lebih banyak dan tetap membawa jumlah tingkat lain", async () => {
    dal.cari.mockResolvedValue([baris("36.73", 2), baris("36.73.01.1001", 37)]);
    const { hasil, jumlah } = await layanan.cari({ q: "serang", tingkat: 4, di: "36" });
    expect(hasil.map((h) => h.kode)).toEqual(["36.73.01.1001"]);
    expect(jumlah).toEqual({ 2: 2, 4: 37 });
    expect(dal.cari).toHaveBeenCalledWith(expect.objectContaining({ di: "36", tingkat: 4, batas: 50 }));
  });

  it("tidak mencari leluhur bila tidak ada hasil", async () => {
    dal.cari.mockResolvedValue([]);
    expect(await layanan.cari({ q: "zz" })).toEqual({ hasil: [], jumlah: {} });
    expect(dal.findByKodes).not.toHaveBeenCalled();
  });
});

describe("permintaan", () => {
  it("menolak kode yang salah bentuk dan induk setingkat desa", () => {
    expect(IsiWilayahQuery.safeParse({}).success).toBe(true);
    expect(IsiWilayahQuery.safeParse({ induk: "36.73" }).success).toBe(true);
    for (const induk of ["3673", "36.73.01.1001", "36%"]) expect(IsiWilayahQuery.safeParse({ induk }).success).toBe(false);
    expect(CariWilayahQuery.safeParse({ q: "a" }).success).toBe(false);
    expect(CariWilayahQuery.parse({ q: " serang ", tingkat: "4" })).toEqual({ q: "serang", tingkat: 4 });
  });
});
