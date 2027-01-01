import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/intensif/papanDal", () => ({}));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({}));
vi.mock("@/lib/dal/farmasi/hasilPantauDal", () => ({}));
vi.mock("@/lib/dal/master/rsProfilDal", () => ({}));
vi.mock("@/lib/dal/master/acuanObatDal", () => ({}));

import { makeHasilPantauService } from "@/lib/services/farmasi/hasilPantauService";
import { makeDataPasienService } from "./dataPasienService";

const KINI = new Date("2026-12-31T04:00:00.000Z");
const jam = (teks: string) => new Date(`2026-12-31T${teks}:00.000Z`);
const nilai = (nama: string, isi: string, satuan = "", kategori = "Analisa Gas Darah") => ({ nama, satuan, nilai: isi, kategori, labTestId: null });
const order = (pada: string, ...values: ReturnType<typeof nilai>[]) => ({ jenis: "Lab", createdAt: jam(pada), diterimaAt: null, results: [{ values }] });

const TANPA_UKURAN = {
  tdSistolik: null, tdDiastolik: null, nadi: null, respirasi: null, suhu: null, spo2: null, gcsEye: null, gcsVerbal: null, gcsMotor: null, skalaNyeri: null,
  beratBadan: null, tinggiBadan: null, statusKesadaran: null, tidakDinilai: {},
};
const ukur = (pada: string, isi: object) => ({ ...TANPA_UKURAN, ...isi, waktuObservasi: jam(pada) });
const PENGUKURAN = [
  ukur("03:00", { tdSistolik: 80, tdDiastolik: 50, nadi: 120, respirasi: 34, suhu: 38, spo2: 91 }),
  ukur("02:00", { gcsEye: 3, gcsVerbal: 4, gcsMotor: 5 }),
];

function layanan({ lab = [] as ReturnType<typeof order>[], ventilasi = [] as string[], obat = [] as string[], pengukuran = PENGUKURAN, fio2 = [] as object[] } = {}) {
  const listHasilLab = vi.fn(async () => lab);
  const dal = {
    pengukuranTerbaru: async () => pengukuran,
    fio2Sejak: async () => fio2,
    ventilasiBerjalan: async () => ventilasi.map((jenis) => ({ jenis })),
  };
  const hasil = makeHasilPantauService({ dal: { listHasilLab, spesimenTes: async () => new Map(), pengukuranTerbaru: async () => pengukuran } as never });
  const vasoaktif = async () => new Map([["k", obat.map((namaObat) => ({ namaObat, rute: "IV" }))]]);
  return { listHasilLab, muat: () => makeDataPasienService({ dal: dal as never, hasil, vasoaktif }).muat({ kunjunganIds: ["k"], patientId: "p" }, KINI) };
}

describe("data pasien untuk kriteria intensif", () => {
  it("membaca tanda vital, GCS, ventilator, dan obat vasoaktif", async () => {
    const data = await layanan({ ventilasi: ["NonInvasif"], obat: ["Norepinefrin 4 mg"] }).muat();
    expect(data).toMatchObject({
      lajuNapas: { nilai: 34, teks: "34 x/menit" }, sistolik: { nilai: 80 }, map: { nilai: 60 }, spo2: { nilai: 91 },
      gcs: { nilai: 12, waktu: "2026-12-31T02:00:00.000Z" },
      ventilator: { nilai: true }, ventilatorInvasif: { nilai: false }, vasoaktif: { nilai: true, teks: "Norepinefrin" },
    });
    expect((await layanan().muat()).vasoaktif).toMatchObject({ nilai: false, teks: "Tidak ada resep obat vasoaktif yang berjalan" });
  });

  it("GCS yang verbalnya tidak bisa dinilai disebut apa adanya dan tidak dijumlahkan", async () => {
    const { gcs, spo2 } = await layanan({ pengukuran: [ukur("03:00", { gcsEye: 2, gcsMotor: 5, tidakDinilai: { gcsVerbal: "Terintubasi", spo2: "Tidak_Terbaca" } }), ...PENGUKURAN] }).muat();
    expect(gcs).toMatchObject({ nilai: null, teks: "E2 VT M5", waktu: "2026-12-31T03:00:00.000Z" });
    expect(spo2?.nilai ?? null).toBeNull();
  });

  it("mengenali gas darah dan elektrolit, tetapi tidak tertukar antara satu dan lainnya", async () => {
    const data = await layanan({ lab: [order("03:30",
      nilai("pH", "7,18"), nilai("pCO2", "62", "mmHg"), nilai("pO2", "80", "mmHg"), nilai("FiO2", "0,5", "%"),
      nilai("Natrium (Na)", "141", "mmol/L", "Elektrolit"), nilai("Kalium (K)", "2,3", "mEq/L", "Elektrolit"), nilai("Kalsium Ion", "1,1", "mmol/L", "Elektrolit"),
      nilai("Laktat", ">15", "mmol/L", "Kimia Darah"),
    )] }).muat();
    expect(data).toMatchObject({
      ph: { nilai: 7.18 }, paco2: { nilai: 62 }, pao2: { nilai: 80 }, fio2: { nilai: 50, teks: "50 %" }, rasioPf: { nilai: 160 },
      natrium: { nilai: 141 }, kalium: { nilai: 2.3 }, kalsiumIon: { nilai: 1.1 }, laktat: { nilai: { min: 15, max: Infinity }, teks: ">15 mmol/L" },
    });
  });

  it("tidak memakai pH urine, satuan yang berbeda, dan rasio dari dua sampel", async () => {
    const data = await layanan({ lab: [
      order("03:30", nilai("pH", "5,0", "", "Urinalisis"), nilai("Kreatinin", "88", "µmol/L", "Kimia Darah"), nilai("pO2", "80", "mmHg")),
      order("01:00", nilai("FiO2", "50", "%")),
    ] }).muat();
    expect(data.ph).toBeUndefined();
    expect(data.kreatinin).toMatchObject({ nilai: null, teks: "88 µmol/L" });
    expect(data.rasioPf).toBeUndefined();
  });

  it("tidak menebak satuan FiO2 yang ditulis sebagai rentang", async () => {
    const data = await layanan({ lab: [order("03:30", nilai("FiO2", "0,5-0,6", "%"), nilai("pO2", "80", "mmHg"))] }).muat();
    expect(data.fio2).toMatchObject({ nilai: null, teks: "0,5-0,6 %" });
    expect(data.rasioPf).toBeUndefined();
  });

  it("FiO2 dari lembar pantau dipasangkan dengan gas darah yang jamnya berdekatan", async () => {
    const lembar = [
      { waktu: jam("03:50"), fio2: 60, perkiraan: false }, { waktu: jam("02:40"), fio2: 40, perkiraan: true }, { waktu: jam("01:00"), fio2: 30, perkiraan: false },
    ];
    const data = await layanan({ lab: [order("02:30", nilai("pO2", "80", "mmHg"))], fio2: lembar }).muat();
    expect(data.fio2).toMatchObject({ nilai: 60, asal: "Lembar pantau", waktu: "2026-12-31T03:50:00.000Z" });
    expect(data.rasioPf).toMatchObject({ nilai: 200, asal: "PaO₂ 80 mmHg, FiO₂ 40 %, perkiraan kanul nasal" });
    const jauh = await layanan({ lab: [order("02:30", nilai("pO2", "80", "mmHg"))], fio2: [lembar[2]] }).muat();
    expect(jauh.rasioPf).toBeUndefined();
  });

  it("FiO2 dari gas darahnya sendiri didahulukan", async () => {
    const data = await layanan({
      lab: [order("03:30", nilai("pO2", "80", "mmHg"), nilai("FiO2", "50", "%"))], fio2: [{ waktu: jam("03:30"), fio2: 40, perkiraan: false }],
    }).muat();
    expect(data.rasioPf).toMatchObject({ nilai: 160 });
  });

  it("FiO2 gas darah yang tidak masuk akal diganti FiO2 lembar di jam yang sama", async () => {
    const data = await layanan({
      lab: [order("03:30", nilai("pO2", "80", "mmHg"), nilai("FiO2", "4", "%"))], fio2: [{ waktu: jam("03:30"), fio2: 40, perkiraan: false }],
    }).muat();
    expect(data.rasioPf).toMatchObject({ nilai: 200 });
  });

  it("hanya membaca hasil tiga hari terakhir", async () => {
    const { listHasilLab, muat } = layanan();
    await muat();
    expect(listHasilLab).toHaveBeenCalledWith("p", new Date("2026-12-28T04:00:00.000Z"));
  });
});
