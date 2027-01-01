import { describe, expect, it } from "vitest";
import { masihDirawat } from "./izin";

const igd = (status: string, disposisi: string | null) => ({ unit: "IGD", status, disposisi });

describe("status resusitasi bisa diubah", () => {
  it("selama pasien dirawat", () => expect(masihDirawat(igd("InService", null), null)).toBe(true));

  it.each([null, "Registered"])("selama pasien IGD menunggu bangsal (rawat inap: %s)", (ranap) => {
    expect(masihDirawat(igd("Completed", "Rawat_Inap"), ranap)).toBe(true);
  });

  it("hanya dari rekam medis rawat inapnya sesudah bangsal menerima", () => {
    expect(masihDirawat(igd("Completed", "Rawat_Inap"), "InService")).toBe(false);
  });

  it("tidak lagi sesudah pasien pulang", () => {
    expect(masihDirawat(igd("Completed", "Pulang"), null)).toBe(false);
    expect(masihDirawat({ unit: "RawatInap", status: "Completed", disposisi: "Pulang" }, null)).toBe(false);
  });
});
