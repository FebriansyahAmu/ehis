import { describe, expect, it } from "vitest";
import { bagiKeTroli, bisaDialihkan, keluarSaatSerah, keTroliSaatSerah, milikPasien, penarikanBerikut, penggantianBerikut, type PemakaianTroli } from "./troli";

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

describe("isi berlebih yang boleh dialihkan ke pasien lain", () => {
  it("hanya yang berasal dari depo, bukan obat milik pasien pertama", () => {
    expect(bisaDialihkan({ dipakai: 1, diganti: 5 }, 0)).toBe(4);
    expect(bisaDialihkan({ dipakai: 1, diganti: 5 }, 2)).toBe(2);
    expect(bisaDialihkan({ dipakai: 1, diganti: 2 }, 2)).toBe(0);
  });
});

describe("penggantian berikutnya", () => {
  const berikut = (t: PemakaianTroli, diserahkan: boolean) => penggantianBerikut(t, milikPasien(t, diserahkan));

  it("dari depo selama obat pasien belum diserahkan", () => {
    expect(berikut(troli(10, 3, 1), false)).toEqual({ jumlah: 2, dariObatPasien: false });
  });

  it("dari obat pasien sesudah diserahkan, selebihnya dari depo", () => {
    expect(berikut(troli(10, 3), true)).toEqual({ jumlah: 3, dariObatPasien: true });
    expect(berikut(troli(4, 6, 2), true)).toEqual({ jumlah: 2, dariObatPasien: true });
    expect(berikut(troli(4, 6, 4), true)).toEqual({ jumlah: 2, dariObatPasien: false });
  });

  it("dari depo bila obat pasien sudah dikembalikan", () => {
    expect(berikut(troli(10, 1, 0, 10), true)).toEqual({ jumlah: 1, dariObatPasien: false });
  });
});

describe("isi troli yang berlebih", () => {
  it("dikembalikan ke pasien sebanyak yang diambil darinya, selebihnya ke depo", () => {
    expect(penarikanBerikut({ dipakai: 0, diganti: 3 }, 2)).toEqual({ jumlah: 2, kePasien: true });
    expect(penarikanBerikut({ dipakai: 0, diganti: 1 }, 0)).toEqual({ jumlah: 1, kePasien: false });
    expect(penarikanBerikut({ dipakai: 2, diganti: 2 }, 5)).toEqual({ jumlah: 0, kePasien: true });
  });

  it("obat yang diserahkan mengisi troli satu per satu sampai habis", () => {
    const igd = { nama: "IGD", dipakai: 2, diganti: 0 };
    const icu = { nama: "ICU", dipakai: 3, diganti: 1 };
    expect(bagiKeTroli([igd, icu], 3)).toEqual([{ tempat: igd, jumlah: 2 }, { tempat: icu, jumlah: 1 }]);
    expect(bagiKeTroli([igd, icu], 0)).toEqual([]);
  });
});
