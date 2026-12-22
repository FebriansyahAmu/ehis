import { describe, expect, it } from "vitest";
import { buatKodebooking } from "./kodebooking";

describe("buatKodebooking", () => {
  it("tanggal diikuti enam huruf tanpa karakter yang mudah tertukar", () => {
    let i = 0;
    const kode = buatKodebooking("2026-12-23", (batas) => i++ % batas);
    expect(kode).toBe("261223ABCDEF");
    const semua = Array.from({ length: 31 }, (_, n) => buatKodebooking("2026-12-23", () => n).slice(6)).join("");
    expect(semua).not.toMatch(/[ILO01]/);
  });
});
