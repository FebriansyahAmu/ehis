import { describe, expect, it } from "vitest";
import { belumTercatat, usulanVolume, type CatatanPemberian, type TerapiMasuk } from "./terapiMasuk";
import { galatVolume } from "./volume";

const pada = (jam: number) => Date.parse("2027-01-02T00:00Z") + jam * 3_600_000;
const catat = (jenis: CatatanPemberian["jenis"], jam: number, nilai: number | null = null): CatatanPemberian => ({ jenis, pada: pada(jam), nilai });
const infus = (...catatan: CatatanPemberian[]): TerapiMasuk => ({ jenis: "Cairan", catatan });
const transfusi = (...catatan: CatatanPemberian[]): TerapiMasuk => ({ jenis: "Transfusi", catatan });
const tercatat = (kategori: string, jam: number, volume: number) => ({ kategori, pada: pada(jam), volume, asal: null });
const HARI = { mulai: pada(7), akhir: pada(13) };

describe("terapi yang belum tercatat di cairan", () => {
  it("infus dihitung dari kecepatannya, hanya di hari lembarnya", () => {
    const berjalan = infus(catat("Mulai", 2, 100), catat("Ubah", 10, 50));
    expect(belumTercatat([berjalan], [], HARI, [])).toEqual([{ jenis: "Infus", diberikan: 450, tercatat: 0 }]);
    expect(belumTercatat([berjalan], [tercatat("IV", 9, 200), tercatat("IV", 12, 200)], HARI, [])).toEqual([]);
  });

  it("infus yang dilepas berhenti dihitung", () => {
    expect(belumTercatat([infus(catat("Mulai", 7, 80), catat("Observasi", 8), catat("Lepas", 9))], [], HARI, [])).toEqual([{ jenis: "Infus", diberikan: 160, tercatat: 0 }]);
  });

  it("tertinggal dua jam masih wajar", () => {
    expect(belumTercatat([infus(catat("Mulai", 11, 100))], [], HARI, [])).toEqual([]);
  });

  it("kantong darah yang selesai dibandingkan dengan yang tercatat", () => {
    const duaKantong = transfusi(catat("Mulai", 8), catat("Lepas", 10, 250), catat("Mulai", 10.5), catat("Lepas", 12, 240));
    expect(belumTercatat([duaKantong], [tercatat("Transfusi", 10, 250)], HARI, [])).toEqual([{ jenis: "Transfusi", diberikan: 490, tercatat: 250 }]);
    expect(belumTercatat([duaKantong], [tercatat("Transfusi", 12, 480)], HARI, [])).toEqual([]);
  });

  it("kantong tanpa volume tetap diingatkan selama belum ada catatannya", () => {
    const kantong = transfusi(catat("Mulai", 8), catat("Reaksi", 9));
    expect(belumTercatat([kantong], [], HARI, [])).toEqual([{ jenis: "Transfusi", diberikan: null, tercatat: 0 }]);
    expect(belumTercatat([kantong], [tercatat("Transfusi", 9, 60)], HARI, [])).toEqual([]);
    expect(belumTercatat([transfusi(catat("Mulai", 12))], [], HARI, [])).toEqual([]);
  });

  it("cairan obat dari MAR tidak menutupi infus yang belum dicatat", () => {
    const berjalan = infus(catat("Mulai", 7, 100));
    const obat = { ...tercatat("IV", 12, 50), asal: "MAR" as const };
    expect(belumTercatat([berjalan], [obat], HARI, ["Meropenem", "Meropenem"])).toEqual([
      { jenis: "Infus", diberikan: 600, tercatat: 0 }, { jenis: "Obat", nama: ["Meropenem"] },
    ]);
  });
});

describe("usulan volume", () => {
  const usul = (terapi: TerapiMasuk, sampai: number, hingga: number | null = null) =>
    usulanVolume(terapi, { hingga: hingga === null ? null : pada(hingga), awalHari: pada(7), sampai: pada(sampai) });
  const berjalan = infus(catat("Mulai", 2, 83), catat("Ubah", 10, 50));

  it("dimulai sejak catatan terakhir, atau sejak lembar dimulai", () => {
    expect(usul(berjalan, 9)).toEqual({ sejak: pada(7), volume: 166, laju: 83 });
    expect(usul(berjalan, 11, 9)).toEqual({ sejak: pada(9), volume: 133, laju: 50 });
    expect(usul(berjalan, 8, 6)).toEqual({ sejak: pada(6), volume: 166, laju: 83 });
    expect(usul(berjalan, 8, 3)).toEqual({ sejak: pada(7), volume: 83, laju: 83 });
  });

  it("jam yang sudah dicatat tidak diusulkan lagi", () => {
    expect(usul(berjalan, 9, 9)).toEqual({ sejak: pada(9), volume: null, laju: 0 });
  });

  it("infus yang dilepas hilang sesudah sisanya dicatat", () => {
    const lepas = infus(catat("Mulai", 7, 80), catat("Lepas", 9));
    expect(usul(lepas, 12)).toEqual({ sejak: pada(7), volume: 160, laju: 0 });
    expect(usul(lepas, 12, 9)).toBeNull();
    expect(usul(infus(catat("Mulai", 10, 80)), 9)).toBeNull();
  });

  it("kantong darah diusulkan sekali, sesudah selesai", () => {
    const darah = transfusi(catat("Mulai", 8), catat("Lepas", 10, 250), catat("Mulai", 10.5), catat("Lepas", 12, 240));
    expect(usul(darah, 9)).toBeNull();
    expect(usul(darah, 11)).toMatchObject({ volume: 250 });
    expect(usul(darah, 13, 11)).toMatchObject({ volume: 240 });
    expect(usul(darah, 13, 12)).toBeNull();
    expect(usul(transfusi(catat("Mulai", 8), catat("Reaksi", 9)), 10)).toMatchObject({ volume: null });
  });
});

describe("volume cairan", () => {
  it("nol hanya untuk urine dan drainase", () => {
    expect(galatVolume("Urine", 0)).toBeNull();
    expect(galatVolume("IV", 0)).toBe("Kosongkan bila tidak ada");
    expect(galatVolume("Urine", -5)).toBe("Volume tidak wajar");
    expect(galatVolume("IV", 2.5)).toBe("Volume harus bilangan bulat");
  });
});
