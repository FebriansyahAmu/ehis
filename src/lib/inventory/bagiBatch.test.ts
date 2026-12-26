import { describe, expect, it } from "vitest";
import { bagiFefo, batchKemasan, batchStokLewat, bedaBatch, bedaTanggal, galatBatch, pasangBatch, type BatchStok } from "./bagiBatch";

const HARI_INI = "2026-12-28";
const stok: BatchStok[] = [
  { id: "a", batchNo: "LAMA", kedaluwarsa: "2026-12-01", jumlah: 5 },
  { id: "b", batchNo: "M-01", kedaluwarsa: "2027-02-01", jumlah: 3 },
  { id: "c", batchNo: "M-02", kedaluwarsa: "2027-09-01", jumlah: 10 },
  { id: "d", batchNo: "ADJ-2026-06-20", kedaluwarsa: null, jumlah: 2 },
];

describe("bagiFefo", () => {
  it("melewati batch kedaluwarsa dan melanjutkan ke batch berikutnya", () => {
    expect(bagiFefo(stok, 5, HARI_INI)).toEqual({
      bagian: [
        { batchId: "b", batchNo: "M-01", kedaluwarsa: "2027-02-01", jumlah: 3 },
        { batchId: "c", batchNo: "M-02", kedaluwarsa: "2027-09-01", jumlah: 2 },
      ],
      kurang: 0,
    });
  });

  it("menyebut kekurangannya, tidak pernah melebihi stok", () => {
    const { bagian, kurang } = bagiFefo(stok, 20, HARI_INI);
    expect(bagian.reduce((n, b) => n + b.jumlah, 0)).toBe(15);
    expect(kurang).toBe(5);
  });
});

describe("batch yang diketik dibandingkan dengan stok", () => {
  it("tahun yang salah ketik diberi tahu, beda hari di bulan yang sama tidak", () => {
    expect(bedaBatch(stok, { batchNo: " m-01 ", kedaluwarsa: "2028-02-28" })).toMatchObject({ batchNo: "M-01", kedaluwarsa: "2027-02-01" });
    expect(bedaBatch(stok, { batchNo: "M-01", kedaluwarsa: "2027-02-28" })).toBeNull();
    expect(bedaBatch(stok, { batchNo: "M-01", kedaluwarsa: "" })).toBeNull();
  });

  it("nomor yang tidak ada di stok diberi tahu, kecuali stoknya memang tanpa nomor kemasan", () => {
    expect(bedaBatch(stok, { batchNo: "M-O1", kedaluwarsa: "2027-02-01" })).toEqual({ batchNo: "M-O1", kedaluwarsa: null });
    expect(bedaBatch(stok, { batchNo: "M-0", kedaluwarsa: "" })).toBeNull();
    expect(bedaBatch([stok[3]], { batchNo: "M-01", kedaluwarsa: "2027-02-01" })).toBeNull();
    expect(bedaBatch(stok, { batchNo: "  ", kedaluwarsa: "2027-02-01" })).toBeNull();
  });

  it("cukup cocok dengan salah satu lokasi", () => {
    const duaLokasi = [{ batchNo: "M-01", kedaluwarsa: "2028-02-01" }, { batchNo: "M-01", kedaluwarsa: "2027-02-01" }];
    expect(bedaTanggal(duaLokasi, { batchNo: "M-01", kedaluwarsa: "2027-02-28" })).toBeNull();
    expect(bedaTanggal(duaLokasi, { batchNo: "BARU", kedaluwarsa: "2027-02-28" })).toBeNull();
  });
});

describe("batchStokLewat", () => {
  it("menemukan batch yang di stok sudah lewat walau tanggal yang ditulis masih berlaku", () => {
    expect(batchStokLewat(stok, [{ batchNo: " lama ", kedaluwarsa: "2027-11-30", jumlah: 1 }], HARI_INI)?.id).toBe("a");
    expect(batchStokLewat(stok, [{ batchNo: "M-01", kedaluwarsa: "2027-02-01", jumlah: 1 }], HARI_INI)).toBeUndefined();
  });
});

describe("pasangBatch", () => {
  it("mencatat batch yang ditulis apoteker dan mengurangi batch yang sama di stok", () => {
    const { tercatat, keluar } = pasangBatch(stok, [{ batchNo: " m-02 ", kedaluwarsa: "2027-09-01", jumlah: 4 }], HARI_INI);
    expect(tercatat).toEqual([{ batchId: "c", batchNo: "m-02", kedaluwarsa: "2027-09-01", jumlah: 4 }]);
    expect(keluar).toEqual([{ batchId: "c", batchNo: "M-02", kedaluwarsa: "2027-09-01", jumlah: 4 }]);
  });

  it("batch yang belum ada di stok tetap tercatat, stoknya diambil dari batch terdekat", () => {
    const { tercatat, keluar } = pasangBatch(stok, [{ batchNo: "X-99", kedaluwarsa: "2028-01-01", jumlah: 4 }], HARI_INI);
    expect(tercatat[0].batchId).toBeNull();
    expect(keluar.map((b) => [b.batchId, b.jumlah])).toEqual([["b", 3], ["c", 1]]);
  });
});

describe("galatBatch", () => {
  const baris = { batchNo: "M-02", kedaluwarsa: "2027-09-01", jumlah: 2 };
  it("menolak batch kosong, kedaluwarsa, dan jumlah yang tidak pas", () => {
    expect(galatBatch([baris], 2, HARI_INI)).toBeNull();
    expect(galatBatch([{ ...baris, batchNo: " " }], 2, HARI_INI)).toMatch("nomor batch");
    expect(galatBatch([{ ...baris, kedaluwarsa: "2026-12-27" }], 2, HARI_INI)).toMatch("kedaluwarsa");
    expect(galatBatch([{ ...baris, kedaluwarsa: "2026-12-27" }], 2, null)).toBeNull();
    expect(galatBatch([baris], 3, HARI_INI)).toBe("Jumlah per batch harus 3, sekarang 2");
  });
});

it("batch buatan sistem tidak dianggap nomor batch dari kemasan", () => {
  expect(stok.map(batchKemasan)).toEqual([true, true, true, false]);
});
