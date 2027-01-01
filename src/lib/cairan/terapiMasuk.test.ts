import { describe, expect, it } from "vitest";
import { belumTercatat, type CatatanPemberian, type TerapiMasuk } from "./terapiMasuk";
import { galatVolume } from "./volume";

const pada = (jam: number) => Date.parse("2027-01-02T00:00Z") + jam * 3_600_000;
const catat = (jenis: CatatanPemberian["jenis"], jam: number, nilai: number | null = null): CatatanPemberian => ({ jenis, pada: pada(jam), nilai });
const infus = (...catatan: CatatanPemberian[]): TerapiMasuk => ({ jenis: "Cairan", catatan });
const transfusi = (...catatan: CatatanPemberian[]): TerapiMasuk => ({ jenis: "Transfusi", catatan });
const tercatat = (kategori: string, jam: number, volume: number) => ({ kategori, pada: pada(jam), volume });
const HARI = { mulai: pada(7), akhir: pada(13) };

describe("terapi yang belum tercatat di cairan", () => {
  it("infus dihitung dari kecepatannya, hanya di hari lembarnya", () => {
    const berjalan = infus(catat("Mulai", 2, 100), catat("Ubah", 10, 50));
    expect(belumTercatat([berjalan], [], HARI)).toEqual([{ jenis: "Infus", diberikan: 450, tercatat: 0 }]);
    expect(belumTercatat([berjalan], [tercatat("IV", 9, 200), tercatat("IV", 12, 200)], HARI)).toEqual([]);
  });

  it("infus yang dilepas berhenti dihitung", () => {
    expect(belumTercatat([infus(catat("Mulai", 7, 80), catat("Observasi", 8), catat("Lepas", 9))], [], HARI)).toEqual([{ jenis: "Infus", diberikan: 160, tercatat: 0 }]);
  });

  it("tertinggal dua jam masih wajar", () => {
    expect(belumTercatat([infus(catat("Mulai", 11, 100))], [], HARI)).toEqual([]);
  });

  it("kantong darah yang selesai dibandingkan dengan yang tercatat", () => {
    const duaKantong = transfusi(catat("Mulai", 8), catat("Lepas", 10, 250), catat("Mulai", 10.5), catat("Lepas", 12, 240));
    expect(belumTercatat([duaKantong], [tercatat("Transfusi", 10, 250)], HARI)).toEqual([{ jenis: "Transfusi", diberikan: 490, tercatat: 250 }]);
    expect(belumTercatat([duaKantong], [tercatat("Transfusi", 12, 480)], HARI)).toEqual([]);
  });

  it("kantong tanpa volume tetap diingatkan selama belum ada catatannya", () => {
    const kantong = transfusi(catat("Mulai", 8), catat("Reaksi", 9));
    expect(belumTercatat([kantong], [], HARI)).toEqual([{ jenis: "Transfusi", diberikan: null, tercatat: 0 }]);
    expect(belumTercatat([kantong], [tercatat("Transfusi", 9, 60)], HARI)).toEqual([]);
    expect(belumTercatat([transfusi(catat("Mulai", 12))], [], HARI)).toEqual([]);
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
