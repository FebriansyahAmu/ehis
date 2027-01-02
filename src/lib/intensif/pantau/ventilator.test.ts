import { describe, expect, it } from "vitest";
import { beratPrediksi, galatVentilator, samaSetelan, tekananDorong, ventilatorPada, type SetelanVentilator } from "./ventilator";

const setelan = (isi: Partial<SetelanVentilator> = {}): SetelanVentilator => ({
  mode: "AC_Volume", ventTidal: 420, ventLaju: 16, ventTekanan: null, ventPeep: 8, ventPuncak: 26, ventPlato: 20, ventFrekuensi: null, ventAmplitudo: null, ventRerata: null, ...isi,
});

describe("setelan ventilator", () => {
  it("tekanan yang mustahil ditolak pada isiannya", () => {
    expect(galatVentilator(setelan())).toEqual({});
    expect(galatVentilator(setelan({ ventPlato: 30 }))).toEqual({ ventPlato: "Tidak bisa di atas tekanan puncak" });
    expect(galatVentilator(setelan({ ventPeep: 27, ventPlato: null }))).toEqual({ ventPuncak: "Tidak bisa di bawah PEEP" });
    expect(galatVentilator(setelan({ ventPeep: 20 }))).toEqual({ ventPlato: "Harus lebih tinggi dari PEEP" });
    expect(galatVentilator(setelan({ ventPeep: null, ventPuncak: null }))).toEqual({});
  });

  it("di CPAP tekanan puncak boleh sama dengan PEEP, dan HFOV hanya memakai angkanya sendiri", () => {
    expect(galatVentilator(setelan({ mode: "CPAP", ventPuncak: 8, ventPlato: null }))).toEqual({});
    const kosong = { ventTidal: null, ventLaju: null, ventPeep: null, ventPuncak: null, ventPlato: null };
    const osilasi = { ventFrekuensi: 10, ventAmplitudo: 28, ventRerata: 12.5 };
    expect(galatVentilator(setelan({ mode: "HFOV", ...kosong, ...osilasi }))).toEqual({});
    expect(galatVentilator(setelan({ ventFrekuensi: 10 }))).toEqual({ ventFrekuensi: "Tidak dipakai di mode ini" });
    expect(galatVentilator(setelan({ mode: "HFOV", ...kosong, ventLaju: 10 }))).toEqual({ ventLaju: "Tidak dipakai di mode ini" });
  });

  it("dua setelan dianggap sama hanya bila semua angkanya sama", () => {
    expect(samaSetelan(setelan(), setelan())).toBe(true);
    expect(samaSetelan(setelan(), setelan({ ventPeep: 5 }))).toBe(false);
    expect(samaSetelan(setelan(), null)).toBe(false);
    expect(samaSetelan(null, null)).toBe(true);
  });

  it("tekanan dorong perlu plato dan PEEP", () => {
    expect(tekananDorong(setelan())).toBe(12);
    expect(tekananDorong(setelan({ ventPeep: null }))).toBeNull();
  });

  it("berat prediksi memakai tinggi dan jenis kelamin", () => {
    expect(beratPrediksi("L", 170)).toBe(66);
    expect(beratPrediksi("P", 160)).toBe(52.4);
    expect(beratPrediksi("P", 60)).toBeNull();
    expect(beratPrediksi(null, 170)).toBeNull();
  });

  it("mencari ventilator yang berjalan pada jamnya", () => {
    const episode = [{ mulaiAt: "2027-01-02T01:00:00.000Z", selesaiAt: "2027-01-02T05:00:00.000Z" }, { mulaiAt: "2027-01-02T09:00:00.000Z", selesaiAt: null }];
    expect(ventilatorPada(episode, "2027-01-02T03:00:00.000Z")).toBe(episode[0]);
    expect(ventilatorPada([{ mulaiAt: "2027-01-02T01:00:42.000Z", selesaiAt: null }], "2027-01-02T01:00:00.000Z")).not.toBeNull();
    expect(ventilatorPada(episode, "2027-01-02T07:00:00.000Z")).toBeNull();
    expect(ventilatorPada(episode, "2027-01-03T07:00:00.000Z")).toBe(episode[1]);
  });
});
