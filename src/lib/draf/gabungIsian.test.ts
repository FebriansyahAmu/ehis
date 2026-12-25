import { describe, expect, it } from "vitest";
import { pasangPerubahan, samaIsi } from "./gabungIsian";

const DASAR = { jenis: "kll", mekanisme: "", lokasi: "", catatan: "lama", kendaraan: [] as string[] };

describe("samaIsi", () => {
  it("membandingkan isi, bukan rujukannya", () => {
    expect(samaIsi({ a: [{ b: 1 }] }, { a: [{ b: 1 }] })).toBe(true);
    expect(samaIsi({ a: [{ b: 1 }] }, { a: [{ b: 2 }] })).toBe(false);
    expect(samaIsi([1, 2], [1])).toBe(false);
    expect(samaIsi([], {})).toBe(false);
    expect(samaIsi(null, {})).toBe(false);
  });

  it("menganggap medan kosong sama dengan medan yang tidak ada", () => {
    expect(samaIsi({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  });
});

describe("pasangPerubahan", () => {
  it("hanya memasang medan yang diubah petugas", () => {
    const isian = { ...DASAR, lokasi: "Jl. Merdeka" };
    const terbaru = { ...DASAR, catatan: "baru" };
    expect(pasangPerubahan({ dasar: DASAR, isian }, terbaru)).toEqual({ ...DASAR, lokasi: "Jl. Merdeka", catatan: "baru" });
  });

  it("memasang medan sekelompok bersama-sama", () => {
    const isian = { ...DASAR, mekanisme: "Terserempet" };
    const terbaru = { ...DASAR, jenis: "kerja", mekanisme: "Ledakan" };
    expect(pasangPerubahan({ dasar: DASAR, isian }, terbaru, [["jenis", "mekanisme"]])).toMatchObject({
      jenis: "kll", mekanisme: "Terserempet",
    });
  });

  it("mengembalikan data terbaru bila tidak ada yang diubah", () => {
    const terbaru = { ...DASAR, kendaraan: ["Bus"] };
    expect(pasangPerubahan({ dasar: DASAR, isian: { ...DASAR } }, terbaru, [["jenis", "mekanisme"]])).toEqual(terbaru);
  });
});
