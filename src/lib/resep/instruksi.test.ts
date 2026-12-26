import { describe, expect, it } from "vitest";
import { lewatKonfirmasi, menungguDokter } from "./instruksi";

const instruksi = (ubahan: Partial<Parameters<typeof lewatKonfirmasi>[0]> = {}) => ({
  dokterPegawaiId: "dr-1", pada: "2026-12-25T18:00:00.000Z", dikonfirmasi: null, ...ubahan,
});

describe("instruksi lisan dan telepon", () => {
  it("disorot bila belum dikonfirmasi lebih dari 24 jam", () => {
    expect(lewatKonfirmasi(instruksi(), Date.parse("2026-12-26T18:00:00.000Z"))).toBe(false);
    expect(lewatKonfirmasi(instruksi(), Date.parse("2026-12-26T18:00:01.000Z"))).toBe(true);
    expect(lewatKonfirmasi(instruksi({ dikonfirmasi: "2026-12-25T19:00:00.000Z" }), Date.parse("2026-12-28T00:00:00.000Z"))).toBe(false);
  });

  it("menunggu hanya dokter yang disebut", () => {
    expect(menungguDokter(instruksi(), "dr-1")).toBe(true);
    expect(menungguDokter(instruksi(), "dr-2")).toBe(false);
    expect(menungguDokter(instruksi({ dokterPegawaiId: null }), null)).toBe(false);
    expect(menungguDokter(instruksi({ dikonfirmasi: "2026-12-25T19:00:00.000Z" }), "dr-1")).toBe(false);
  });
});
