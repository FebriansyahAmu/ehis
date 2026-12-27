import { describe, expect, it } from "vitest";
import { ringkasIrisan } from "./komposisi";

const IRISAN = [
  { kunci: "a", jumlah: 1 },
  { kunci: "b", jumlah: 7 },
  { kunci: null, jumlah: 2 },
  { kunci: "c", jumlah: 4 },
];

describe("komposisi", () => {
  it("mengurutkan dari yang terbanyak tanpa mengubah masukan", () => {
    expect(ringkasIrisan(IRISAN, 4)).toEqual({
      utama: [{ kunci: "b", jumlah: 7 }, { kunci: "c", jumlah: 4 }, { kunci: null, jumlah: 2 }, { kunci: "a", jumlah: 1 }],
      lainnya: null,
      total: 14,
    });
    expect(IRISAN[0].kunci).toBe("a");
  });

  it("menggabungkan sisanya tanpa kehilangan jumlah", () => {
    expect(ringkasIrisan(IRISAN, 3)).toEqual({
      utama: [{ kunci: "b", jumlah: 7 }, { kunci: "c", jumlah: 4 }],
      lainnya: { jenis: 2, jumlah: 3 },
      total: 14,
    });
  });
});
