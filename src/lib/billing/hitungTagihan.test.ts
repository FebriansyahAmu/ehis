import { describe, expect, it } from "vitest";
import { TANPA_PENYESUAIAN, kamarBelumBertarif, lebihBayar, sisaTagihan, statusBayar, totalTagihan } from "./hitungTagihan";

describe("totalTagihan", () => {
  it("sama dengan subtotal bila tidak ada penyesuaian", () => {
    expect(totalTagihan(150_000, TANPA_PENYESUAIAN)).toBe(150_000);
  });

  it("mengenakan PPN sesudah diskon, lalu menambah materai", () => {
    expect(totalTagihan(100_000, { diskonInvoice: 10_000, ppnPct: 11, materai: 10_000 })).toBe(109_900);
  });

  it("tidak pernah negatif karena diskon", () => {
    expect(totalTagihan(50_000, { diskonInvoice: 80_000, ppnPct: 0, materai: 0 })).toBe(0);
  });
});

it("kamar belum bertarif menahan finalisasi otomatis, kecuali barisnya dibatalkan", () => {
  const kamar = { kategori: "Akomodasi", untariffed: true };
  expect(kamarBelumBertarif([{ kategori: "Tindakan", untariffed: true }, { ...kamar, untariffed: false }])).toBe(false);
  expect(kamarBelumBertarif([kamar])).toBe(true);
  expect(kamarBelumBertarif([{ ...kamar, voided: true }])).toBe(false);
});

describe("statusBayar", () => {
  it.each([
    [0, 0, 0, "Draft"],
    [0, 0, 500_000, "Draft"],
    [0, 10_000, 0, "Belum Lunas"],
    [0, 10_000, 10_000, "Lunas"],
    [100_000, 100_000, 0, "Belum Lunas"],
    [100_000, 100_000, 40_000, "Lunas Sebagian"],
    [100_000, 100_000, 100_000, "Lunas"],
    [100_000, 0, 0, "Lunas"],
  ])("bruto %i, total %i, dibayar %i → %s", (bruto, total, dibayar, status) => {
    expect(statusBayar({ bruto, total, dibayar })).toBe(status);
  });

  it("menganggap tagihan lunas saat diskon menutup sisanya", () => {
    const total = totalTagihan(100_000, { diskonInvoice: 10_000, ppnPct: 0, materai: 0 });
    expect([statusBayar({ bruto: 100_000, total, dibayar: 90_000 }), sisaTagihan(total, 90_000)]).toEqual(["Lunas", 0]);
  });
});

describe("lebihBayar", () => {
  it("hanya dihitung dari tagihan yang sudah final", () => {
    expect(lebihBayar(true, 60_000, 100_000)).toBe(40_000);
    expect(lebihBayar(true, 100_000, 100_000)).toBe(0);
    expect(lebihBayar(false, 60_000, 500_000)).toBe(0);
  });
});
