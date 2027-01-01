import { describe, expect, it } from "vitest";
import { ATURAN_BAWAAN } from "@/lib/shift/jamShift";
import { balansHari, type SumberBalans } from "./balans";
import { cairanPerJam, type EntriPukul } from "./perJam";

const HARI = "2027-01-02";
const entri = (waktu: string, kategori: string, volume: number, lain: Partial<EntriPukul> = {}): EntriPukul => ({
  tanggal: HARI, waktu, kategori, volume, shift: waktu >= "07:00" && waktu < "14:00" ? "Pagi" : "Malam", tipe: ["Urine", "Drainase"].includes(kategori) ? "output" : "intake", ...lain,
});
const sumber = (isi: EntriPukul[], ganti: Partial<SumberBalans> = {}) => ({
  pengukuran: [{ tanggal: HARI, beratBadan: 60, suhu: 37 }], iwlManual: [], aturan: ATURAN_BAWAAN, masa: { mulai: "2027-01-01T10:00", akhir: null }, kini: "2027-01-02T10:30", ...ganti, entri: isi,
});

describe("cairan per jam", () => {
  const ISI = [entri("07:10", "IV", 500), entri("08:05", "Urine", 60), entri("08:40", "Drainase", 20), entri("10:15", "Oral", 100)];

  it("menjumlahkan menurut jam lembarnya, mulai shift Pagi", () => {
    const jam = cairanPerJam(sumber(ISI), HARI);
    expect(jam).toHaveLength(24);
    expect(jam.slice(0, 4).map(({ masuk, keluar, urine }) => [masuk, keluar, urine])).toEqual([[500, null, null], [null, 80, 60], [null, null, null], [100, null, null]]);
  });

  it("catatan lewat tengah malam masuk jam terakhir lembar itu", () => {
    const jam = cairanPerJam(sumber([entri("06:30", "Urine", 40)], { kini: "2027-01-03T08:00" }), HARI);
    expect(jam[23].urine).toBe(40);
  });

  it("balans berjalan dikurangi IWL, dan jam terakhirnya sama dengan balans hari itu", () => {
    const jam = cairanPerJam(sumber(ISI), HARI);
    expect(jam.slice(0, 5).map(({ balans }) => balans)).toEqual([475, 370, 345, 432, null]);
    expect(jam[3].balans).toBe(balansHari(sumber(ISI), HARI).selisih);
  });

  it("yang dibatalkan tetap ada di daftarnya tetapi tidak dihitung", () => {
    const [pertama] = cairanPerJam(sumber([entri("07:10", "IV", 500, { batal: {} })]), HARI);
    expect(pertama).toMatchObject({ masuk: null, balans: -25 });
    expect(pertama.entri).toHaveLength(1);
  });

  it("jam sebelum dirawat dan sesudah pulang tidak berbalans", () => {
    const jam = cairanPerJam(sumber([], { masa: { mulai: "2027-01-02T08:20", akhir: "2027-01-02T09:10" }, kini: "2027-01-03T01:00" }), HARI);
    expect(jam.map(({ balans }) => balans !== null).slice(0, 5)).toEqual([false, true, true, false, false]);
  });
});
