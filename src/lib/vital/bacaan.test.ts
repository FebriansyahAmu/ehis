import { describe, expect, it } from "vitest";
import { bacaUkuran, bacaVital, sebutAlasan, ukuranLama, waktuLain } from "./bacaan";
import type { Pengukuran } from "./parameter";
import { BATAS_KEPALA, BATAS_TAB, peringatanVital } from "./peringatan";
import { mapTerkini, susunTerkini, tanpaUkuran } from "./terkini";

const PAGI = "2027-01-01T01:00:00.000Z";
const SIANG = "2027-01-01T05:00:00.000Z";

const LENGKAP = { tdSistolik: 120, tdDiastolik: 80, nadi: 80, respirasi: 16, suhu: 36.6, spo2: 98, gcsEye: 4, gcsVerbal: 5, gcsMotor: 6, skalaNyeri: 0 };
const ukur = (waktuObservasi: string, vitalSigns: object, lain: Partial<Pengukuran> = {}) => {
  const kosong = tanpaUkuran();
  return { waktuObservasi, vitalSigns: { ...kosong.vitalSigns, ...vitalSigns }, statusKesadaran: null, tidakDinilai: {}, ...lain };
};
const nilai = (pengukuran: Pengukuran) => Object.fromEntries(bacaVital(pengukuran).map((b) => [b.ukuran, b.nilai]));

describe("nilai terkini", () => {
  it("ukuran yang dilewati tetap memakai nilai lama beserta jamnya", () => {
    const terkini = susunTerkini([
      ukur(SIANG, { nadi: 90 }, { tidakDinilai: { suhu: "Tidak_Diukur" } }),
      ukur(PAGI, LENGKAP, { statusKesadaran: "Compos_Mentis" }),
    ]);
    expect(terkini?.vitalSigns).toMatchObject({ nadi: 90, suhu: 36.6 });
    expect(terkini?.waktu).toMatchObject({ nadi: SIANG, suhu: PAGI, kesadaran: PAGI });
    expect(terkini && ukuranLama(terkini, SIANG).map((b) => b.ukuran)).toEqual(["td", "respirasi", "suhu", "spo2", "gcs", "skalaNyeri", "kesadaran"]);
  });

  it("ukuran yang tidak bisa dinilai tidak diisi nilai lama", () => {
    const terkini = susunTerkini([ukur(SIANG, {}, { tidakDinilai: { spo2: "Tidak_Terukur", skalaNyeri: "Tersedasi" } }), ukur(PAGI, LENGKAP)]);
    expect(terkini?.vitalSigns).toMatchObject({ spo2: null, skalaNyeri: null });
    expect(terkini && bacaUkuran("spo2", terkini)).toMatchObject({ nilai: null, alasan: "Tidak terbaca alat", waktu: SIANG });
  });

  it("MAP arteri tidak bertahan di samping tekanan darah yang lebih baru", () => {
    const arteriBaru = susunTerkini([ukur(SIANG, { mapArteri: 62 }), ukur(PAGI, LENGKAP)]);
    expect(arteriBaru && mapTerkini(arteriBaru)).toEqual({ nilai: 62, asal: "Arteri", waktu: SIANG });
    const mansetBaru = susunTerkini([ukur(SIANG, LENGKAP), ukur(PAGI, { mapArteri: 62 })]);
    expect(mansetBaru && mapTerkini(mansetBaru)).toEqual({ nilai: 93, asal: "Terhitung", waktu: SIANG });
    expect(arteriBaru && bacaUkuran("td", arteriBaru)).toMatchObject({ nilai: "120/80", waktu: PAGI, rinci: expect.stringMatching(/^MAP arteri 62 /) });
    expect(bacaUkuran("td", ukur(PAGI, { ...LENGKAP, mapArteri: 91 })).rinci).toBe("MAP arteri 91");
  });

  it("GCS dan tekanan darah diambil utuh dari satu pengukuran", () => {
    const terkini = susunTerkini([
      ukur(SIANG, { gcsEye: 2, gcsMotor: 5, tdSistolik: 80 }, { tidakDinilai: { gcsVerbal: "Terintubasi", td: "Palpasi" } }),
      ukur(PAGI, LENGKAP),
    ]);
    expect(terkini && nilai(terkini)).toMatchObject({ gcs: "E2 VT M5", td: "80/palpasi" });
  });

  it("jam nilai lama disebut, harinya hanya bila berbeda", () => {
    const [pagi, siang, kemarin] = ["2027-01-01T08:00", "2027-01-01T15:00", "2026-12-31T20:00"].map((t) => new Date(t).toISOString());
    expect(waktuLain(siang, siang)).toBeNull();
    expect(waktuLain(pagi, siang)).toBe("08:00");
    expect(waktuLain(kemarin, siang)).toContain("31 Des");
  });

  it("belum pernah diukur berarti tidak ada", () => {
    expect(susunTerkini([])).toBeNull();
  });
});

describe("tulisan nilai", () => {
  it("menulis nilai lengkap dengan rinciannya", () => {
    const pengukuran = ukur(PAGI, LENGKAP, { statusKesadaran: "Compos_Mentis" });
    expect(nilai(pengukuran)).toEqual({
      td: "120/80", nadi: "80", respirasi: "16", suhu: "36,6", spo2: "98", gcs: "15", skalaNyeri: "0", kesadaran: "Compos mentis",
    });
    expect(bacaUkuran("td", pengukuran).rinci).toBe("MAP 93");
    expect(bacaUkuran("gcs", pengukuran).rinci).toBe("E4 V5 M6");
  });

  it("tidak menulis apa pun untuk yang tidak diukur", () => {
    expect(new Set(Object.values(nilai(ukur(PAGI, {}))))).toEqual(new Set([null]));
    expect(bacaUkuran("gcs", ukur(PAGI, { gcsEye: 1, gcsMotor: 1 }, { tidakDinilai: { gcsVerbal: "Tersedasi" } })).nilai).toBe("E1 VNT M1");
  });
});

describe("alasan tidak dinilai", () => {
  it("disebut per alasan, tanpa yang hanya dilewati dan tanpa palpasi", () => {
    expect(sebutAlasan({ tidakDinilai: { td: "Palpasi", suhu: "Tidak_Diukur", spo2: "Tidak_Terukur", skalaNyeri: "Tersedasi", kesadaran: "Tersedasi" } }))
      .toBe("SpO₂: tidak terbaca alat; Skala nyeri, Kesadaran: tersedasi atau lumpuh karena obat");
    expect(sebutAlasan({ tidakDinilai: { suhu: "Tidak_Diukur" } })).toBeNull();
  });
});

describe("peringatan", () => {
  const tingkat = (vital: object, batas = BATAS_KEPALA, kelompok: "dewasa" | "bayi" | null = "dewasa") =>
    Object.fromEntries(bacaVital(ukur(PAGI, vital)).map(({ ukuran }) => [ukuran, peringatanVital(ukuran, ukur(PAGI, vital), batas, kelompok).tingkat]));

  it("yang belum diukur kosong, bukan kritis", () => {
    expect(new Set(Object.values(tingkat({})))).toEqual(new Set(["kosong"]));
  });

  it("menandai nilai di luar batas beserta arahnya", () => {
    expect(tingkat({ ...LENGKAP, tdSistolik: 79, nadi: 105, spo2: 94, suhu: 39.6, gcsEye: 1, gcsVerbal: 1, skalaNyeri: 4 })).toEqual({
      td: "kritis", nadi: "waspada", respirasi: "normal", spo2: "waspada", suhu: "kritis", gcs: "kritis", skalaNyeri: "waspada", kesadaran: "kosong",
    });
    expect(peringatanVital("nadi", ukur(PAGI, { nadi: 45 }), BATAS_TAB, "dewasa")).toEqual({ tingkat: "kritis", arah: "Rendah" });
  });

  it("GCS yang hanya sebagian terisi tidak dianggap kosong", () => {
    expect(tingkat({ gcsEye: 2, gcsMotor: 5 }).gcs).toBe("netral");
  });

  it("batas dewasa tidak dipakai untuk nadi, napas, dan tekanan darah bayi", () => {
    expect(tingkat({ ...LENGKAP, nadi: 150, respirasi: 45, tdSistolik: 75, tdDiastolik: 40, spo2: 88 }, BATAS_TAB, "bayi")).toMatchObject({
      nadi: "netral", respirasi: "netral", td: "netral", spo2: "kritis",
    });
  });

  it("nadi, napas, dan tekanan darah anak yang jauh di luar kelaziman tetap ditandai", () => {
    expect(tingkat({ ...LENGKAP, nadi: 30, respirasi: 4, tdSistolik: 50, tdDiastolik: 20 }, BATAS_KEPALA, "bayi")).toMatchObject({
      nadi: "kritis", respirasi: "kritis", td: "kritis",
    });
    expect(peringatanVital("nadi", ukur(PAGI, { nadi: 240 }), BATAS_TAB, "bayi")).toEqual({ tingkat: "kritis", arah: "Tinggi" });
    expect(tingkat({}, BATAS_TAB, "bayi").td).toBe("kosong");
  });
});
