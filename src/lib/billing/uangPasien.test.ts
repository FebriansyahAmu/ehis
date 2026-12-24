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

  it("kunjungan yang dibatalkan hanya menerima pengembalian", () => {
    expect(uang(0, 100_000, true)).toContain("sudah dibatalkan");
    expect(uang(100_000, -100_000, true)).toBeNull();
  });
});
