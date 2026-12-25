import { describe, expect, it, vi } from "vitest";

const cari = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/patients", () => ({ searchPatients: cari }));

import { SARINGAN_AWAL, sumberPasien } from "./daftarPasien";

describe("sumberPasien", () => {
  it("tidak mengirim saringan bawaan", async () => {
    await sumberPasien(SARINGAN_AWAL).ambil({ limit: 25 });
    expect(cari).toHaveBeenCalledWith(
      { q: undefined, penjamin: undefined, saring: undefined, urut: "terbaru", ringkas: "1", limit: 25 },
      undefined,
    );
  });

  it("memberi kunci berbeda untuk saringan yang berbeda", () => {
    const kunci = [
      SARINGAN_AWAL,
      { ...SARINGAN_AWAL, penjamin: "BPJS" as const },
      { ...SARINGAN_AWAL, kata: "siti" },
      { ...SARINGAN_AWAL, urut: "nama" as const },
    ].map((saringan) => sumberPasien(saringan).kunci);
    expect(new Set(kunci).size).toBe(4);
  });
});
