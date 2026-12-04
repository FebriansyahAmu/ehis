// Uji notasi kode E-Klaim C-T5 (bangun & urai) — dipakai koding iDRG/INA-CBG dan baca balik sesudah import.

import { describe, expect, it } from "vitest";
import { bangunNotasi, grupSettingKe, tandaKode, uraiNotasi } from "./notasiKode";

describe("bangunNotasi", () => {
  it("diagnosa: kode digabung `#`, jumlah diabaikan", () => {
    expect(bangunNotasi([{ kode: "S71.0", jumlah: 1 }, { kode: "A00.1", jumlah: 3 }], "dx")).toBe("S71.0#A00.1");
  });

  it("prosedur: `+N` untuk N > 1, kode berulang = setting berbeda", () => {
    expect(bangunNotasi([{ kode: "86.22", jumlah: 2 }, { kode: "86.22", jumlah: 1 }], "px")).toBe("86.22+2#86.22");
  });

  it("daftar kosong = `#` (hapus semua), bukan string kosong (tanpa perubahan)", () => {
    expect(bangunNotasi([], "dx")).toBe("#");
  });
});

describe("uraiNotasi", () => {
  it("bentuk tersimpan E-Klaim dev (`87.44+2`) → kode + jumlah", () => {
    expect(uraiNotasi("87.44+2")).toEqual([{ kode: "87.44", jumlah: 2 }]);
    expect(uraiNotasi("A09.0#E86")).toEqual([
      { kode: "A09.0", jumlah: 1 },
      { kode: "E86", jumlah: 1 },
    ]);
  });

  it("kosong / `#` / null = tidak ada kode", () => {
    expect(uraiNotasi("")).toEqual([]);
    expect(uraiNotasi("#")).toEqual([]);
    expect(uraiNotasi(null)).toEqual([]);
  });

  it("bagian kosong dilewati, huruf dirapikan, jumlah dibatasi 1–99", () => {
    expect(uraiNotasi(" a09.0 ##86.22+250#86.22+0")).toEqual([
      { kode: "A09.0", jumlah: 1 },
      { kode: "86.22", jumlah: 99 },
      { kode: "86.22", jumlah: 1 },
    ]);
  });

  it("pulang-pergi dengan bangunNotasi", () => {
    const px = [{ kode: "86.22", jumlah: 2 }, { kode: "88.38", jumlah: 1 }, { kode: "86.22", jumlah: 1 }];
    expect(uraiNotasi(bangunNotasi(px, "px"))).toEqual(px);
  });
});

describe("tandaKode & grupSettingKe", () => {
  it("tanda membedakan urutan dan jumlah", () => {
    expect(tandaKode([{ kode: "A", jumlah: 1 }, { kode: "B", jumlah: 1 }])).not.toBe(tandaKode([{ kode: "B", jumlah: 1 }, { kode: "A", jumlah: 1 }]));
    expect(tandaKode([{ kode: "A", jumlah: 2 }])).not.toBe(tandaKode([{ kode: "A", jumlah: 1 }]));
  });

  it("setting ke-N hanya untuk kode berulang", () => {
    const kodes = ["86.22", "88.38", "86.22"];
    expect(kodes.map((_, i) => grupSettingKe(kodes, i))).toEqual([1, null, 2]);
  });
});
