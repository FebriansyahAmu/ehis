import { describe, expect, it } from "vitest";
import type { RencanaPantauDTO } from "@/lib/schemas/intensif/rencanaPantau";
import { isianRencanaDari, periksaIsianRencana } from "./isianRencana";

const BERLAKU: RencanaPantauDTO = {
  id: "r1", aksi: "Percepat", jedaMenit: 120, jedaPerawatMenit: 15, sasaran: { map: { min: 65, maks: null }, rass: { min: -2, maks: 0 }, spo2: { min: 92, maks: 96 }, tidal: { min: null, maks: 8 }, dorong: null },
  catatan: "Pantau urine", alasan: "Tekanan turun", dokter: "dr. Budi", petugas: "Ns. Ani", ruanganNama: "ICU", pada: "2027-01-02T03:00:00.000Z",
};
const BARU = { beroksigen: false, adaRencana: false };

describe("isian rencana dokter", () => {
  it("dimulai dari jeda dan sasaran dokter yang berlaku, lalu kembali menjadi isi yang sama", () => {
    const { galat, isi } = periksaIsianRencana(isianRencanaDari(BERLAKU), { beroksigen: false, adaRencana: true });
    expect(galat).toEqual({});
    expect(isi).toEqual({ jedaMenit: 120, sasaran: BERLAKU.sasaran, catatan: "Pantau urine" });
  });

  it("sasaran SpO2 lama tidak ikut dikirim begitu instruksi oksigennya ada", () => {
    const { galat, isi } = periksaIsianRencana(isianRencanaDari(BERLAKU), { beroksigen: true, adaRencana: true });
    expect([galat, isi.sasaran.spo2]).toEqual([{}, null]);
    const setengah = { ...isianRencanaDari(BERLAKU), spo2: { min: "", maks: "96" } };
    expect(periksaIsianRencana(setengah, { beroksigen: true, adaRencana: true }).galat).toEqual({});
  });

  it("rencana pertama harus berisi, dan batas atas saja belum cukup", () => {
    const kosong = isianRencanaDari(null);
    expect(periksaIsianRencana(kosong, BARU).galat).toHaveProperty("jedaMenit");
    expect(periksaIsianRencana({ ...kosong, map: { min: "", maks: "90" } }, BARU).galat).toEqual({ map: "Isi batas bawahnya juga" });
    expect(periksaIsianRencana({ ...kosong, map: { min: "65,5", maks: "" } }, BARU).galat).toHaveProperty("map");
    expect(periksaIsianRencana({ ...kosong, rass: { min: "-2", maks: "" } }, BARU).galat).toHaveProperty("rass");
    expect(periksaIsianRencana({ ...kosong, tidal: { min: "4", maks: "" } }, BARU).galat).toEqual({ tidal: "Isi batas atasnya juga" });
  });
});
