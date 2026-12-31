import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/intensif/rawatDal", () => ({}));

import { masukIntensif } from "@/lib/intensif/masuk";
import { rangkaiRawat } from "./rawatIntensif";

const jam = (hari: number, pukul = 3) => new Date(Date.UTC(2026, 11, hari, pukul));
const ranap = (waktuKunjungan: Date) => ({ id: "ri", dilayaniAt: waktuKunjungan, waktuKunjungan, mutasi: [], kelas: "ICU" });
const asal = (akhirRawat: Date) => [{
  ranapId: "ri",
  igd: { id: "igd", dilayaniAt: jam(10), waktuKunjungan: jam(10), akhirRawat, ventilasi: [], mutasi: [{ id: "m1", selesaiAt: jam(10, 6), dariKelas: null, keKelas: "ICU" }] },
}] as never;

describe("rangkaiRawat", () => {
  it("menyambung kunjungan IGD ke rawat inapnya", () => {
    const { kunjunganIds, rawat } = rangkaiRawat(ranap(jam(11)), asal(jam(11, 1)));
    expect(kunjunganIds).toEqual(["ri", "igd"]);
    expect(masukIntensif(rawat)).toEqual({ pada: jam(10, 6), mutasiId: "m1" });
  });

  it("tidak menyambung bila rawat inapnya baru didaftarkan sehari sesudah IGD selesai", () => {
    expect(rangkaiRawat(ranap(jam(13)), asal(jam(11, 1)))).toMatchObject({ kunjunganIds: ["ri"], igd: null });
  });

  it("kunjungan tanpa asal IGD berdiri sendiri", () => {
    expect(rangkaiRawat(ranap(jam(11)), [])).toMatchObject({ kunjunganIds: ["ri"], igd: null, rawat: { mulaiAt: jam(11) } });
  });
});
