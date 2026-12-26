import { describe, expect, it } from "vitest";
import { keluarSaatSerah, keTroliSaatSerah, penggantianBerikut, type PemakaianTroli } from "./troli";

const troli = (jumlah: number, dipakai: number, diganti = 0, kembali = 0): PemakaianTroli => ({ jumlah, dipakai, diganti, kembali });

describe("penyerahan obat yang sebagian dipakai dari troli", () => {
  it("yang sudah diganti dari depo tidak keluar lagi", () => {
    expect(keluarSaatSerah(troli(10, 2, 2))).toBe(8);
    expect(keTroliSaatSerah(troli(10, 2, 1))).toBe(1);
  });

  it("penggantian yang catatan pemakaiannya dibatalkan tidak mengurangi obat pasien", () => {
    expect(keluarSaatSerah(troli(10, 0, 2))).toBe(10);
  });

  it("yang kembali ke troli tidak melebihi obat yang diserahkan", () => {
    expect(keTroliSaatSerah(troli(2, 5))).toBe(2);
    expect(keTroliSaatSerah(troli(4, 5, 1))).toBe(3);
  });
});

describe("penggantian berikutnya", () => {
  it("dari depo selama obat pasien belum diserahkan", () => {
    expect(penggantianBerikut(troli(10, 3, 1), false)).toEqual({ jumlah: 2, dariObatPasien: false });
  });

  it("dari obat pasien sesudah diserahkan, selebihnya dari depo", () => {
    expect(penggantianBerikut(troli(10, 3), true)).toEqual({ jumlah: 3, dariObatPasien: true });
    expect(penggantianBerikut(troli(4, 6, 2), true)).toEqual({ jumlah: 2, dariObatPasien: true });
    expect(penggantianBerikut(troli(4, 6, 4), true)).toEqual({ jumlah: 2, dariObatPasien: false });
  });

  it("dari depo bila obat pasien sudah dikembalikan", () => {
    expect(penggantianBerikut(troli(10, 1, 0, 10), true)).toEqual({ jumlah: 1, dariObatPasien: false });
  });
});
