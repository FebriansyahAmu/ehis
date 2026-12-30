import { expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ peta: vi.fn<() => Promise<{ localId: string; ihsId: string }[]>>() }));
vi.mock("@/lib/dal/fhir/encounterSourceDal", () => ({
  listPindahRuangan: async () => [{ selesaiAt: new Date("2026-12-02T00:00Z"), dariRuanganId: "r-lama", dariKelas: "Kelas_2", keRuanganId: "r-icu", keKelas: "ICU" }],
  listRuangan: async () => [{ id: "r-lama", nama: "Melati" }, { id: "r-icu", nama: "ICU" }],
}));
vi.mock("@/lib/dal/fhir/resourceMapDal", () => ({ findManyByLocal: palsu.peta }));

import { lokasiEncounter } from "./lokasiEncounter";

const kini = { id: "k-1", ruanganId: "r-icu", kelas: "ICU" };

it("ruangan lama yang belum terpetakan hanya dicatat, kunjungannya tetap dikirim", async () => {
  palsu.peta.mockResolvedValue([{ localId: "r-icu", ihsId: "L-2" }]);
  const lokasi = await lokasiEncounter("sandbox", kini);
  expect(lokasi.daftar.map((l) => l.ihsId)).toEqual(["L-2"]);
  expect(lokasi.kurang).toBeNull();
  expect(lokasi.catatan).toContain("Melati");
});

it("ruangan pasien sekarang wajib terpetakan", async () => {
  palsu.peta.mockResolvedValue([{ localId: "r-lama", ihsId: "L-1" }]);
  const lokasi = await lokasiEncounter("sandbox", kini);
  expect(lokasi.daftar.map((l) => l.ihsId)).toEqual(["L-1", null]);
  expect(lokasi.kurang).toContain("ICU");
  expect(lokasi.catatan).toBeNull();
});
