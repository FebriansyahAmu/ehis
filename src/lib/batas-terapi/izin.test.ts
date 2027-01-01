import { describe, expect, it } from "vitest";
import { izinUbah } from "./izin";

const igd = (status: string, disposisi: string | null) => ({ unit: "IGD", status, disposisi });

describe("yang boleh diubah", () => {
  it("semuanya selama pasien dirawat", () => expect(izinUbah(igd("InService", null), null)).toBe("Semua"));

  it.each([null, "Registered"])("hanya kembali ke resusitasi penuh selama menunggu bangsal (rawat inap: %s)", (ranap) => {
    expect(izinUbah(igd("Completed", "Rawat_Inap"), ranap)).toBe("Cabut");
  });

  it("dari rekam medis rawat inapnya sesudah bangsal menerima", () => {
    expect(izinUbah(igd("Completed", "Rawat_Inap"), "InService")).toBe("Tidak");
  });

  it("tidak ada sesudah pasien pulang", () => {
    expect(izinUbah(igd("Completed", "Pulang"), null)).toBe("Tidak");
    expect(izinUbah({ unit: "RawatInap", status: "Completed", disposisi: "Pulang" }, null)).toBe("Tidak");
  });
});
