import { describe, expect, it } from "vitest";
import { periksaPilihan, pesanPilihanHilang, saringanLayar } from "./pilihanTempat";

const DAFTAR = [{ id: "jantung" }, { id: "anak" }];

describe("pilihan tempat di layar TV", () => {
  it("dipakai apa adanya selama daftar terbaru belum termuat", () => {
    expect(periksaPilihan(["hapus"], null)).toEqual({ berlaku: ["hapus"], hilang: 0 });
  });

  it("melewati tempat yang sudah tidak ada", () => {
    expect(periksaPilihan(["hapus", "anak"], DAFTAR)).toEqual({ berlaku: ["anak"], hilang: 1 });
    expect(periksaPilihan(["hapus"], DAFTAR)).toEqual({ berlaku: [], hilang: 1 });
    expect(periksaPilihan([], DAFTAR)).toEqual({ berlaku: [], hilang: 0 });
  });

  it.each([
    { keadaan: "tanpa pilihan: semua tempat tampil", dipilih: [], saringan: [] },
    { keadaan: "sebagian hilang: yang masih ada saja", dipilih: ["hapus", "anak"], saringan: ["anak"] },
    { keadaan: "semuanya hilang: tetap terbatas, tidak melebar ke semua tempat", dipilih: ["hapus"], saringan: ["hapus"] },
  ])("$keadaan", ({ dipilih, saringan }) => {
    expect(saringanLayar(dipilih, periksaPilihan(dipilih, DAFTAR))).toEqual(saringan);
  });

  it("memberi tahu petugas hanya bila ada pilihan yang hilang", () => {
    expect(pesanPilihanHilang({ berlaku: ["anak"], hilang: 0 }, "poliklinik")).toBeNull();
    expect(pesanPilihanHilang({ berlaku: ["anak"], hilang: 1 }, "poliklinik")).toBe(
      "1 pilihan poliklinik layar ini sudah tidak ada. Pilih lagi di Atur tampilan.",
    );
    expect(pesanPilihanHilang({ berlaku: [], hilang: 2 }, "pos farmasi")).toBe(
      "Pilihan pos farmasi layar ini sudah tidak ada, jadi belum ada panggilan yang tampil. Pilih lagi di Atur tampilan.",
    );
  });
});
