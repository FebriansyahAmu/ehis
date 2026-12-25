import { describe, expect, it } from "vitest";
import type { FarmasiOrder } from "@/components/farmasi/farmasiShared";
import { samaIsi } from "@/lib/draf/gabungIsian";
import { bisaDiserahkan, obatSiap, serahKosong } from "./dispensing/isianSerah";
import { bisaDitelaah, substitusiKosong, susunSubstitusi, telaahKosong } from "./telaah/isianTelaah";

const resep = (ubahan: Partial<FarmasiOrder> = {}): FarmasiOrder =>
  ({
    id: "r1",
    status: "Diterima",
    items: [
      { id: "a", namaObat: "Panadol", isLASA: false },
      { id: "b", namaObat: "Dobutamin", isLASA: true },
    ],
    ...ubahan,
  }) as FarmasiOrder;

describe("telaah", () => {
  it("hanya bisa diisi sesudah resep diterima dan sebelum ditelaah", () => {
    expect(bisaDitelaah(resep())).toBe(true);
    expect(bisaDitelaah(resep({ status: "Menunggu" }))).toBe(false);
    expect(bisaDitelaah(resep({ status: "Dibatalkan" }))).toBe(false);
    expect(bisaDitelaah(resep({ telaah: {} as FarmasiOrder["telaah"] }))).toBe(false);
  });

  it("kembali dianggap kosong bila centang dan substitusi dibatalkan", () => {
    const kosong = telaahKosong(resep());
    expect(kosong.lasa).toEqual({ b: false });
    expect(samaIsi({ ...kosong, substitusi: { a: undefined } }, kosong)).toBe(true);
  });

  it("menyusun substitusi hanya dari nama generik yang terisi", () => {
    const isian = {
      ...telaahKosong(resep()),
      substitusi: { a: { namaGenerik: " Parasetamol ", alasan: "" }, b: { namaGenerik: " ", alasan: "stok" } },
    };
    expect(susunSubstitusi(resep(), isian)).toEqual([
      { itemId: "a", namaAsli: "Panadol", namaGenerik: "Parasetamol", alasan: undefined },
    ]);
    expect([...substitusiKosong(isian)]).toEqual(["b"]);
  });
});

describe("penyerahan", () => {
  it("hanya bisa diisi sesudah telaah disetujui", () => {
    expect(bisaDiserahkan(resep({ status: "Ditelaah" }))).toBe(true);
    expect(bisaDiserahkan(resep({ status: "Dikembalikan" }))).toBe(false);
    expect(bisaDiserahkan(resep({ status: "Selesai" }))).toBe(false);
  });

  it("mewajibkan cek LASA hanya untuk obat LASA", () => {
    const [biasa, lasa] = resep().items;
    const { cek } = serahKosong(resep());
    const terperiksa = { ...cek.a, label: true, limaBenar: true };
    expect(obatSiap(biasa, cek.a)).toBe(false);
    expect(obatSiap(biasa, terperiksa)).toBe(true);
    expect(obatSiap(lasa, terperiksa)).toBe(false);
    expect(obatSiap(lasa, { ...terperiksa, lasa: true })).toBe(true);
  });
});
