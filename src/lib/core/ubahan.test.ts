import { describe, expect, it } from "vitest";
import { hanyaUbahan } from "./ubahan";

describe("hanyaUbahan", () => {
  it("menyisakan isian yang benar-benar diubah, termasuk yang dikosongkan", () => {
    const awal = { kode: "INT", kodeBpjs: "INT" as string | null, aktif: true };
    expect(hanyaUbahan(awal, { ...awal })).toEqual({});
    expect(hanyaUbahan(awal, { ...awal, kodeBpjs: null })).toEqual({ kodeBpjs: null });
  });
});
