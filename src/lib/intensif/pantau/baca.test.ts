import { describe, expect, it } from "vitest";
import { tanpaUkuran } from "@/lib/vital/terkini";
import { kelompokLembar, kelompokPantau, sebutPantau, type Acuan, type PengukuranPantau } from "./baca";
import { TANPA_SASARAN } from "@/lib/intensif/rencana/sasaran";
import { pantauKosong, type IsiPantau } from "./isi";
import type { SetelanVentilator } from "./ventilator";

const DEWASA: Acuan = { kelompok: "dewasa", umurTahun: 50 };
const ukur = (vitalSigns: object, pantau: Partial<IsiPantau> | null = {}, lain: Partial<PengukuranPantau> = {}): PengukuranPantau => ({
  ...tanpaUkuran(), ...lain, vitalSigns: { ...tanpaUkuran().vitalSigns, ...vitalSigns }, pantau: pantau && { ...pantauKosong(), ...pantau },
});
const setelan = (isi: Partial<SetelanVentilator>): SetelanVentilator => ({
  mode: "AC_Volume", ventTidal: null, ventLaju: null, ventTekanan: null, ventPeep: null, ventPuncak: null, ventPlato: null,
  ventFrekuensi: null, ventAmplitudo: null, ventRerata: null, ...isi,
});
const baca = (p: PengukuranPantau, acuan = DEWASA) =>
  Object.fromEntries(kelompokPantau(acuan).flatMap(({ parameter }) => parameter).map((u) => [u.kunci, u.baca(p, acuan)]));

describe("membaca lembar pantau", () => {
  it("MAP menyebut asalnya, dan yang dari arteri diberi tanda", () => {
    expect(baca(ukur({ tdSistolik: 120, tdDiastolik: 60 })).map).toMatchObject({ nilai: "80", tanda: null });
    expect(baca(ukur({ tdSistolik: 120, tdDiastolik: 60, mapArteri: 76 })).map).toMatchObject({ nilai: "76", tanda: "A" });
    expect(baca(ukur({ tdSistolik: 120 })).map.nilai).toBeNull();
  });

  it("MAP, SpO2, dan RASS tidak berwarna selama sasarannya belum ditetapkan", () => {
    const sel = baca(ukur({ tdSistolik: 70, tdDiastolik: 40, spo2: 82 }, { rass: -4 }));
    expect([sel.map, sel.spo2, sel.rass].map((s) => s.tingkat)).toEqual(["netral", "netral", "netral"]);
    expect(sel.rass).toMatchObject({ nilai: "−4", arti: expect.stringContaining("Sedasi dalam") });
  });

  it("yang di luar sasarannya berwarna dan menyebut sasarannya", () => {
    const sasaran = { ...TANPA_SASARAN, map: { min: 65, maks: null }, rass: { min: -2, maks: 0 }, spo2: { min: 92, maks: 96 } };
    const sel = baca(ukur({ tdSistolik: 70, tdDiastolik: 40, spo2: 91 }, { rass: -4 }, { sasaran }));
    expect(sel.map).toMatchObject({ nilai: "50", tingkat: "kritis", arti: "Di bawah sasaran 65. Terhitung dari tekanan darah" });
    expect(sel.rass).toMatchObject({ tingkat: "waspada", arti: expect.stringMatching(/^Lebih dalam dari sasaran −2 sampai 0\. Sedasi dalam/) });
    expect(sel.spo2).toMatchObject({ tingkat: "waspada", arti: "Di bawah sasaran 92" });
    expect(baca(ukur({ mapArteri: 70, spo2: 95 }, { rass: -1 }, { sasaran })).map.tingkat).toBe("netral");
  });

  it("volume tidal per kg dan tekanan dorong berwarna hanya bila di luar batas dokter", () => {
    const acuan = { ...DEWASA, beratPrediksi: 60 };
    const ventilator = setelan({ ventTidal: 660, ventPeep: 8, ventPlato: 30 });
    const tanpaBatas = baca(ukur({}, { ventilator }), acuan);
    expect(tanpaBatas.ventTidal).toMatchObject({ nilai: "660", tingkat: "netral", arti: "11 mL per kg berat prediksi" });
    expect(tanpaBatas.ventPlato).toMatchObject({ tingkat: "netral", arti: "Tekanan dorong 22" });
    const sasaran = { ...TANPA_SASARAN, tidal: { min: null, maks: 8 }, dorong: { min: null, maks: 15 } };
    const berbatas = baca(ukur({}, { ventilator }, { sasaran }), acuan);
    expect(berbatas.ventTidal).toMatchObject({ tingkat: "waspada", arti: "11 mL per kg berat prediksi, di atas sasaran 8" });
    expect(berbatas.ventPlato).toMatchObject({ tingkat: "waspada", arti: "Tekanan dorong 22, di atas sasaran 15" });
    expect(baca(ukur({}, { ventilator: setelan({ ventTidal: 480 }) }, { sasaran }), acuan).ventTidal.tingkat).toBe("netral");
    expect(baca(ukur({}, { ventilator }, { sasaran })).ventTidal).toMatchObject({ tingkat: "netral", arti: expect.stringContaining("tinggi badannya belum diukur") });
  });

  it("baris ventilator mengikuti mode yang dipakai hari itu", () => {
    const hari = { acuan: DEWASA, mulaiAt: "2027-01-02T00:00:00.000Z", akhirAt: "2027-01-03T00:00:00.000Z" };
    const kunci = (baris: PengukuranPantau[], episode: { mulaiAt: string; selesaiAt: string | null }[] = []) =>
      kelompokLembar({ ...hari, baris, ventilator: { episode } }).find(({ judul }) => judul === "Ventilator")?.parameter.map((p) => p.kunci);
    const osilasi = ukur({}, { ventilator: setelan({ mode: "HFOV", ventFrekuensi: 9.5 }) });
    const biasa = ukur({}, { ventilator: setelan({ ventLaju: 16 }) });
    expect(kunci([])).toBeUndefined();
    expect(kunci([], [{ mulaiAt: "2027-01-01T00:00:00.000Z", selesaiAt: null }])).toEqual(["ventMode", "ventTidal", "ventLaju", "ventTekanan", "ventPeep", "ventPuncak", "ventPlato"]);
    expect(kunci([osilasi])).toEqual(["ventMode", "ventFrekuensi", "ventAmplitudo", "ventRerata"]);
    expect(kunci([osilasi, biasa])).toHaveLength(10);
    expect(baca(osilasi).ventFrekuensi.nilai).toBe("9,5");
  });

  it("nyeri dibaca dari skala yang dipakai", () => {
    const cpot = { wajah: 1, gerakan: 1, otot: 1, ventilasi: 0 };
    expect(baca(ukur({}, { cpot }, { tidakDinilai: { skalaNyeri: "Dinilai_CPOT" } })).nyeri).toMatchObject({ nilai: "CPOT 3", tingkat: "waspada", tidakDinilai: null });
    expect(baca(ukur({ skalaNyeri: 2 })).nyeri.nilai).toMatch(/^2/);
  });

  it("irama tanpa curah jantung, pupil janggal, dan delirium ditonjolkan", () => {
    const sel = baca(ukur({}, {
      irama: "VF", rass: -1, cam: { berubah: true, perhatian: true, pikiran: null },
      pupilKanan: { ukuran: 3, reaksi: "Cepat" }, pupilKiri: { ukuran: 5, reaksi: "Tidak_Ada" },
    }));
    expect(sel).toMatchObject({
      irama: { nilai: "VF", tingkat: "kritis" }, cam: { nilai: "Positif", tingkat: "waspada" },
      pupil: { nilai: "3+ 5−", tingkat: "waspada", arti: "Kanan 3 mm, cepat; kiri 5 mm, tidak bereaksi; tidak bereaksi" },
    });
  });

  it("alasan tidak dinilai tetap terbaca", () => {
    expect(baca(ukur({}, { tidakDinilai: { rass: "Pelumpuh_Otot", cam: "Menolak" } }))).toMatchObject({
      rass: { nilai: null, tidakDinilai: "Lumpuh karena obat" }, cam: { nilai: null, tidakDinilai: "Pasien menolak" },
    });
  });

  it("skala dewasa tidak tampil untuk anak", () => {
    const kunci = Object.keys(baca(ukur({}), { kelompok: "anak", umurTahun: 6 }));
    expect(kunci).not.toEqual(expect.arrayContaining(["rass"]));
    expect(kunci).not.toContain("cam");
    expect(kunci).toContain("pupil");
  });

  it("catatan dari bangsal terbaca tanpa isian intensif", () => {
    expect(baca(ukur({ nadi: 80 }, null))).toMatchObject({ nadi: { nilai: "80" }, irama: { nilai: null }, fio2: { nilai: null } });
  });

  it("isian intensif diringkas menjadi satu kalimat", () => {
    const isi = ukur({ mapArteri: 70 }, { irama: "Fibrilasi_Atrium", fio2: 32, fio2Perkiraan: true, rass: 1, cpot: { wajah: 0, gerakan: 0, otot: 0, ventilasi: 1 } });
    expect(sebutPantau(isi)).toBe("MAP 70 mmHg, Irama AF, FiO₂ 32 %, RASS +1, CPOT 1");
    expect(sebutPantau(ukur({ nadi: 80 }))).toBeNull();
  });
});
