import { describe, expect, it } from "vitest";
import { keVital } from "@/lib/schemas/observation";
import { belumDiisi, isianDari, isianKosong, jarangTerjadi, medanBerubah, periksaIsian, pilihAlasan, samaIsianVital, sisanyaTidakDiukur, type IsianVital } from "./isianVital";

const TERISI: IsianVital = {
  ...isianKosong(), tdSistolik: "120", tdDiastolik: "80", nadi: "80", respirasi: "16", suhu: "36,6", spo2: "98",
  gcsEye: "4", gcsVerbal: "5", gcsMotor: "6", skalaNyeri: "0", kesadaran: "Compos_Mentis",
};
const ubah = (isian: IsianVital, perubahan: Partial<IsianVital>) => ({ ...isian, ...perubahan });

describe("isian tanda vital", () => {
  it("mulai kosong dan tidak bisa disimpan", () => {
    const { galat, isi } = periksaIsian(isianKosong(), "dewasa");
    expect(isi).toBeNull();
    expect(Object.keys(galat ?? {})).toHaveLength(10);
    expect(belumDiisi(isianKosong())).toHaveLength(10);
  });

  it("nyeri 0 dan suhu berkoma tersimpan sebagai angka", () => {
    expect(periksaIsian(TERISI, "dewasa").isi).toMatchObject({ skalaNyeri: 0, suhu: 36.6, tidakDinilai: {} });
  });

  it("huruf di isian angka disebut pada isiannya", () => {
    expect(periksaIsian(ubah(TERISI, { nadi: "8o" }), "dewasa").galat).toEqual({ nadi: "Nadi diisi dengan angka" });
  });

  it("batasnya mengikuti umur pasien", () => {
    const cepat = ubah(TERISI, { respirasi: "90" });
    expect(periksaIsian(cepat, "neonatus").galat).toBeNull();
    expect(periksaIsian(cepat, "dewasa").galat).toEqual({ respirasi: "Laju napas untuk dewasa 0 sampai 80" });
    expect(jarangTerjadi(ubah(TERISI, { nadi: "25" }), "nadi", "dewasa")).toBe(true);
  });

  it("memilih alasan mengosongkan nilainya, kecuali sistolik palpasi", () => {
    const tanpaSpo2 = ubah(TERISI, pilihAlasan(TERISI, "spo2", "Tidak_Terukur"));
    expect(tanpaSpo2).toMatchObject({ spo2: "", tidakDinilai: { spo2: "Tidak_Terukur" } });
    const palpasi = ubah(TERISI, pilihAlasan(TERISI, "td", "Palpasi"));
    expect(periksaIsian(palpasi, "dewasa").isi).toMatchObject({ tdSistolik: 120, tdDiastolik: null, tidakDinilai: { td: "Palpasi" } });
    expect(ubah(palpasi, pilihAlasan(palpasi, "td", null)).tidakDinilai).toEqual({});
  });

  it("menandai sisanya tidak diukur tanpa menyentuh yang sudah diisi", () => {
    const sebagian = ubah(isianKosong(), { nadi: "88" });
    const lengkap = ubah(sebagian, sisanyaTidakDiukur(sebagian));
    expect(lengkap.tidakDinilai).not.toHaveProperty("nadi");
    expect(periksaIsian(lengkap, "dewasa").isi).toMatchObject({ nadi: 88, suhu: null });
  });

  it("koreksi dimulai dari isi catatan lama tanpa dianggap berubah", () => {
    const { isi } = periksaIsian(TERISI, "dewasa");
    if (!isi) throw new Error("isian seharusnya sah");
    const { statusKesadaran, tidakDinilai } = isi;
    const lama = isianDari({ vitalSigns: keVital(isi), statusKesadaran, tidakDinilai, waktuObservasi: "2027-01-01T01:00:00.000Z" });
    expect(samaIsianVital(lama, TERISI)).toBe(true);
    expect(lama.waktu).not.toBeNull();
  });

  it("mengubah alasan menghapus galat ukuran terkait", () => {
    expect(medanBerubah({ tidakDinilai: {} })).toMatchObject({ td: true, tdSistolik: true, nadi: true });
    expect(medanBerubah({ waktu: null })).toMatchObject({ waktuObservasi: true });
  });
});
