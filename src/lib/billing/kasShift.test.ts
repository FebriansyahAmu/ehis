import { describe, expect, it } from "vitest";
import { galatSelisih, kasSeharusnya } from "./kasShift";

describe("kasSeharusnya", () => {
  it("menghitung saldo awal, uang tunai yang masuk, dan refund tunai", () => {
    const kas = { bukaSaldoAwal: 200_000, totalByMetode: { Tunai: 900_000 }, totalRefundTunai: 100_000 };
    expect(kasSeharusnya(kas)).toBe(1_000_000);
  });

  it("bisa minus bila refund tunai melebihi uang yang ada", () => {
    expect(kasSeharusnya({ bukaSaldoAwal: 0, totalByMetode: { Tunai: 0 }, totalRefundTunai: 50_000 })).toBe(-50_000);
  });
});

describe("galatSelisih", () => {
  it("tidak meminta catatan bila uangnya pas", () => {
    expect(galatSelisih(0)).toBeNull();
  });

  it("meminta catatan bila uangnya lebih atau kurang", () => {
    expect(galatSelisih(-10_000)).toContain("kurang Rp10.000");
    expect(galatSelisih(25_000, "  ok  ")).toContain("lebih Rp25.000");
    expect(galatSelisih(-10_000, "salah kembalian")).toBeNull();
  });
});
