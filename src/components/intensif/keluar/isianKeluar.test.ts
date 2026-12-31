import { describe, expect, it } from "vitest";
import type { AlatKeluarDTO, ObatKeluarDTO } from "@/lib/schemas/intensif/keluar";
import { bodyKeluar, ISIAN_KOSONG, periksaKeluar, tulisTerapi, type IsianKeluar } from "./isianKeluar";

const obat = (id: string, ubah: Partial<ObatKeluarDTO> = {}): ObatKeluarDTO => ({
  id, nama: `Obat ${id}`, aturan: "1 g · 2×1 · IV", isHAM: false, diresepkanAt: "2027-01-01T00:00:00.000Z", dilanjutkan: false, ...ubah,
});
const alat = (id: string, dilanjutkan = false): AlatKeluarDTO => ({ jenis: "Terapi", id, nama: "NaCl 0,9% 80 ml/jam", sejakAt: "2027-01-01T00:00:00.000Z", dilanjutkan });
const isian = (ubah: Partial<IsianKeluar>): IsianKeluar => ({ ...ISIAN_KOSONG, ...ubah });

describe("periksaKeluar", () => {
  it("menahan obat dan alat yang belum diputuskan", () => {
    expect(Object.keys(periksaKeluar({ obat: [obat("a"), obat("b")], alat: [alat("c")] }, ISIAN_KOSONG))).toEqual(["a", "b", "c"]);
  });

  it("memakai keputusan yang sudah tersimpan di server", () => {
    expect(periksaKeluar({ obat: [obat("a", { dilanjutkan: true })], alat: [alat("c", true)] }, ISIAN_KOSONG)).toEqual({});
  });

  it("meminta alasan saat keputusan tersimpan diubah menjadi berhenti", () => {
    const diubah = isian({ obat: { a: { keputusan: "Stop", alasan: null, catatan: "" } } });
    expect(periksaKeluar({ obat: [obat("a", { dilanjutkan: true })], alat: [] }, diubah)).toEqual({ a: "Pilih alasan berhenti" });
  });
});

describe("bodyKeluar", () => {
  it("hanya mengirim obat yang masih berjalan", () => {
    const lama = isian({ obat: { hilang: { keputusan: "Lanjut", alasan: null, catatan: "" }, a: { keputusan: "Lanjut", alasan: null, catatan: "" } } });
    expect(bodyKeluar({ obat: [obat("a")], alat: [] }, lama).obat.map(({ id }) => id)).toEqual(["a"]);
  });

  it("membuang alasan yang tidak lagi berlaku", () => {
    const diubah = isian({ obat: { a: { keputusan: "Lanjut", alasan: "Alergi", catatan: "ruam" }, b: { keputusan: "Tunda", alasan: "Alergi", catatan: " cek besok " } }, catatan: " ok " });
    expect(bodyKeluar({ obat: [obat("a"), obat("b")], alat: [alat("c")] }, diubah)).toEqual({
      obat: [{ id: "a", keputusan: "Lanjut", alasan: null, catatan: "" }, { id: "b", keputusan: "Tunda", alasan: null, catatan: "cek besok" }],
      alat: [{ jenis: "Terapi", id: "c" }],
      catatan: "ok",
    });
  });
});

describe("tulisTerapi", () => {
  it("menulis satu baris per obat dan alat", () => {
    expect(tulisTerapi({ obat: [obat("a")], alat: [alat("c")] }, 200)).toBe("Obat a 1 g · 2×1 · IV\nNaCl 0,9% 80 ml/jam");
  });

  it("menyebut jumlah yang tidak muat, tanpa memotong nama obat", () => {
    const hasil = tulisTerapi({ obat: Array.from({ length: 20 }, (_, i) => obat(`${i}`)), alat: [] }, 120);
    expect(hasil.length).toBeLessThanOrEqual(120);
    expect(hasil.split("\n")).toEqual(["Obat 0 1 g · 2×1 · IV", "Obat 1 1 g · 2×1 · IV", "Obat 2 1 g · 2×1 · IV", "dan 17 lainnya, lihat daftar obat"]);
  });
});
