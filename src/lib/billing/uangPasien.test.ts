import { describe, expect, it } from "vitest";
import { galatPerubahanUang } from "./uangPasien";

const uang = (diterima: number, perubahan: number, kunjunganBatal = false) =>
  galatPerubahanUang({ kunjunganBatal, diterima, perubahan });

describe("galatPerubahanUang", () => {
  it("pembayaran dan pengembalian biasa diterima", () => {
    expect(uang(0, 2_000_000)).toBeNull();
    expect(uang(2_000_000, -500_000)).toBeNull();
    expect(uang(2_000_000, -2_000_000)).toBeNull();
  });

  it("pengembalian tidak boleh melebihi uang yang masih dipegang", () => {
    expect(uang(1_500_000, -2_000_000)).toContain("Rp1.500.000");
    expect(uang(0, -1)).not.toBeNull();
  });

  it("pembayaran tidak boleh melebihi sisa tagihan", () => {
    const bayar = (diterima: number, perubahan: number) =>
      galatPerubahanUang({ kunjunganBatal: false, diterima, perubahan, tagihan: 500_000 });
    expect(bayar(0, 500_000)).toBeNull();
    expect(bayar(200_000, 300_000)).toBeNull();
    expect(bayar(200_000, 300_001)).toContain("Rp300.000");
    expect(bayar(500_000, 500_000)).toBe("Tagihan ini sudah lunas");
  });

  it("kunjungan yang dibatalkan hanya menerima pengembalian", () => {
    expect(uang(0, 100_000, true)).toContain("sudah dibatalkan");
    expect(uang(100_000, -100_000, true)).toBeNull();
  });
});
