import { describe, expect, it } from "vitest";
import { isianPantauKosong, medanPantauBerubah, pantauDari, periksaPantau, type IsianPantau } from "../isianPantau";
import { gantiMode, isianVentilatorDari, samakanSetelan, VENTILATOR_KOSONG, ventilatorTerisi } from "./isianVentilator";

const isian = (perubahan: Partial<IsianPantau>): IsianPantau => ({ ...isianPantauKosong(), nadi: "96", ...perubahan });
const SETELAN = { ventMode: "AC_Volume", ventTidal: "420", ventLaju: "16", ventPeep: "8", ventPuncak: "28", ventPlato: "22" } as const;

describe("isian ventilator", () => {
  it("setelan dan yang terukur ikut tersimpan, yang kosong tetap kosong", () => {
    expect(periksaPantau(isian(SETELAN), "dewasa").isi?.pantau?.ventilator).toEqual({
      mode: "AC_Volume", ventTidal: 420, ventLaju: 16, ventTekanan: null, ventPeep: 8, ventPuncak: 28, ventPlato: 22, ventFrekuensi: null, ventAmplitudo: null, ventRerata: null,
    });
    expect(pantauDari(isian({})).ventilator).toBeNull();
  });

  it("angka tanpa mode, tekanan yang terbalik, dan angka di luar batas ditolak di isiannya", () => {
    expect(periksaPantau(isian({ ventPeep: "8" }), "dewasa").galat).toEqual({ ventMode: "Pilih mode ventilatornya" });
    expect(periksaPantau(isian({ ...SETELAN, ventPlato: "6" }), "dewasa").galat).toEqual({ ventPlato: "Harus lebih tinggi dari PEEP" });
    expect(periksaPantau(isian({ ...SETELAN, ventLaju: "400" }), "dewasa").galat).toHaveProperty("ventLaju");
  });

  it("menyamakan setelan tidak ikut mengisi hasil ukur", () => {
    const disamakan = isian(samakanSetelan({ mode: "PS", ventLaju: null, ventTekanan: 10, ventPeep: 5, ventFrekuensi: null, ventAmplitudo: null, ventRerata: null }));
    expect(disamakan).toMatchObject({ ventMode: "PS", ventLaju: "", ventTekanan: "10", ventPeep: "5", ventTidal: "", ventPlato: "" });
    expect(ventilatorTerisi(disamakan)).toBe(true);
    expect(ventilatorTerisi(VENTILATOR_KOSONG)).toBe(false);
  });

  it("berganti ke atau dari HFOV mengosongkan angka yang tidak dipakai", () => {
    const osilasi = { ventFrekuensi: "9,5", ventAmplitudo: "28", ventRerata: "12,5" };
    expect(periksaPantau(isian({ ventMode: "HFOV", ...osilasi }), "neonatus").isi?.pantau?.ventilator).toMatchObject({ mode: "HFOV", ventFrekuensi: 9.5, ventAmplitudo: 28, ventRerata: 12.5 });
    expect(isian({ ...osilasi, ventPeep: "6", ...gantiMode("PS") })).toMatchObject({ ventMode: "PS", ventFrekuensi: "", ventRerata: "", ventPeep: "6" });
    expect(periksaPantau(isian({ ...SETELAN, ...gantiMode("HFOV") }), "dewasa").isi?.pantau?.ventilator).toMatchObject({ mode: "HFOV", ventLaju: null, ventPeep: null });
  });

  it("koreksi dimulai dari setelan lama", () => {
    const setelan = pantauDari(isian(SETELAN)).ventilator;
    expect(isianVentilatorDari(setelan)).toEqual({ ...VENTILATOR_KOSONG, ...SETELAN });
    expect(isianVentilatorDari(null)).toEqual(VENTILATOR_KOSONG);
  });

  it("galat ventilator hilang saat jam atau salah satu setelannya diubah", () => {
    expect(medanPantauBerubah({ waktu: null })).toMatchObject({ ventMode: true });
    expect(medanPantauBerubah({ ventPeep: "5" })).toMatchObject({ ventMode: true, ventPlato: true, ventPuncak: true });
  });
});
