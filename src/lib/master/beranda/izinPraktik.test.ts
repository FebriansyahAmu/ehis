import { describe, expect, it } from "vitest";
import { ringkasIzinPraktik, type DokterBerizin } from "./izinPraktik";

const dokter = (id: string, berlakuHingga: string | null, noSip: string | null = "SIP-1"): DokterBerizin => ({
  id, nama: `dr. ${id}`, spesialis: "Penyakit Dalam", noSip, berlakuHingga,
});

const HARI_INI = "2026-12-27";

describe("masa berlaku SIP", () => {
  it("masih berlaku pada hari terakhirnya, lewat keesokan harinya", () => {
    const hasil = ringkasIzinPraktik([dokter("a", "2026-12-27"), dokter("b", "2026-12-26")], HARI_INI);
    expect(hasil).toMatchObject({ lewat: 1, segera: 1, berlaku: 0, belumDiisi: 0 });
    expect(hasil.perluDiurus.map(({ id, sisaHari }) => [id, sisaHari])).toEqual([["b", -1], ["a", 0]]);
  });

  it("memberi tanda sejak 90 hari sebelumnya", () => {
    expect(ringkasIzinPraktik([dokter("a", "2027-03-27"), dokter("b", "2027-03-28")], HARI_INI)).toMatchObject({ segera: 1, berlaku: 1 });
  });

  it("menganggap SIP tanpa nomor atau tanpa tanggal belum diisi", () => {
    const hasil = ringkasIzinPraktik([dokter("a", null), dokter("b", "2030-01-01", " "), dokter("c", "2030-01-01", null)], HARI_INI);
    expect(hasil).toEqual({ lewat: 0, segera: 0, berlaku: 0, belumDiisi: 3, perluDiurus: [] });
  });

  it("menampilkan paling banyak tiga yang paling mendesak", () => {
    const banyak = Array.from({ length: 8 }, (_, i) => dokter(String(i), `2027-01-0${i + 1}`));
    expect(ringkasIzinPraktik(banyak, HARI_INI).perluDiurus).toHaveLength(3);
  });
});
