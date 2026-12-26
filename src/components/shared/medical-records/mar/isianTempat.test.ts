import { describe, expect, it } from "vitest";
import type { MarEntryDTO, TempatObatDTO } from "@/lib/schemas/mar/mar";
import { BATCH_LAIN, galatTempat, opsiBatch, pilihanTempat, tempatAwal, TIDAK_TERBACA, TIDAK_TERDAFTAR, toTempat } from "./isianTempat";

const BATCH = { batchNo: "FNT-1", kedaluwarsa: "2027-05-31", jumlah: 4 };
const TROLI: TempatObatDTO = { id: "t-1", nama: "Troli Melati", sumber: "TroliEmergensi", jumlah: 4, batch: [BATCH] };
const TROLI_LAIN: TempatObatDTO = { ...TROLI, id: "t-2", nama: "Troli ICU" };
const LEMARI: TempatObatDTO = { ...TROLI, id: "t-3", nama: "Lemari", sumber: "StokRuangan" };
const KOSONG = tempatAwal(undefined);
const pilih = (semua: TempatObatDTO[], ubahan: object = {}, isian = KOSONG) =>
  pilihanTempat(isian, semua, { sumber: "TroliEmergensi", dijaga: false, ...ubahan });

describe("memilih troli", () => {
  it("satu troli yang cocok langsung terpilih, beberapa troli memakai yang terakhir dipakai", () => {
    expect(pilih([TROLI, LEMARI]).nilai).toBe("t-1");
    expect(pilih([TROLI, TROLI_LAIN]).nilai).toBeNull();
    expect(pilih([TROLI, TROLI_LAIN], { terakhir: "t-2" }).nilai).toBe("t-2");
    expect(galatTempat(pilih([TROLI, TROLI_LAIN]), KOSONG).tempat).toContain("Pilih troli");
    expect(galatTempat(pilih([LEMARI]), KOSONG).tempat).toBeNull();
  });

  it("troli yang belum terdaftar tetap bisa dicatat", () => {
    const isian = { ...KOSONG, tempat: TIDAK_TERDAFTAR };
    const pilihan = pilih([TROLI], {}, isian);
    expect(galatTempat(pilihan, isian).tempat).toBeNull();
    expect(toTempat(pilihan, isian)).toEqual({});
  });
});

describe("batch dari troli", () => {
  it("terisi sendiri bila hanya satu, kecuali untuk narkotika dan High Alert", () => {
    expect(toTempat(pilih([TROLI]), KOSONG)).toEqual({ tempatId: "t-1", batch: { batchNo: "FNT-1", kedaluwarsa: "2027-05-31" } });
    expect(toTempat(pilih([TROLI], { dijaga: true }), KOSONG)).toEqual({ tempatId: "t-1", batch: undefined });
  });

  it("batch lain ditulis dari kemasannya", () => {
    const isian = { ...KOSONG, batch: BATCH_LAIN, batchLain: " FNT-9 ", kedaluwarsaLain: "2027-01-31" };
    expect(toTempat(pilih([TROLI], {}, isian), isian)).toEqual({ tempatId: "t-1", batch: { batchNo: "FNT-9", kedaluwarsa: "2027-01-31" } });
    const kosong = { ...isian, batchLain: "" };
    expect(galatTempat(pilih([TROLI], {}, kosong), kosong).batchLain).toContain("nomor batch");
  });

  it("catatan yang dibuka lagi mempertahankan batch yang sudah habis dari troli", () => {
    const entri = { sumberObat: "TroliEmergensi", jumlah: 1, tempat: { id: "t-1", nama: "Troli Melati" }, batch: { batchNo: "LAMA-1", kedaluwarsa: "2027-02-28" } } as MarEntryDTO;
    const isian = tempatAwal(entri);
    expect(toTempat(pilih([TROLI], {}, isian), isian, entri.batch)).toEqual({ tempatId: "t-1", batch: entri.batch });
    expect(toTempat(pilih([], { entri }, isian), isian, entri.batch)).toEqual({ tempatId: "t-1", batch: entri.batch });
    expect(pilih([TROLI_LAIN], { entri }, isian)).toMatchObject({ nilai: "t-1", daftar: [{ id: "t-2" }, { id: "t-1", nama: "Troli Melati" }] });
    const opsi = (dijaga: boolean) => opsiBatch(TROLI, { asal: entri.batch, dijaga, tanggal: "2026-12-26", satuan: "ampul" }).map((o) => o.nilai);
    expect(opsi(false)).toEqual(["FNT-1", "LAMA-1", BATCH_LAIN, TIDAK_TERBACA]);
    expect(opsi(true)).toEqual(["FNT-1", "LAMA-1", BATCH_LAIN]);
  });
});
