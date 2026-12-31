import type { LabParameterRow, LabRujukanRow, LabTestRecord } from "./labTestCatalog";

type Rujukan = Omit<LabRujukanRow, "id">;

export interface ParameterIntensif extends Omit<LabParameterRow, "id" | "urutan" | "rujukan"> {
  rujukan: Rujukan[];
}

export interface PemeriksaanIntensif extends Omit<LabTestRecord, "id" | "status" | "parameters"> {
  parameters: ParameterIntensif[];
}

const dewasa = (low: number, high: number): Rujukan[] => [{ gender: "LP", low, high }];

const angka = (nama: string, satuan: string, isi: Partial<ParameterIntensif> = {}): ParameterIntensif => ({ nama, satuan, tipeHasil: "Numerik", rujukan: [], ...isi });

const BELUM_DISAHKAN = "Rentang rujukan dewasa dari pustaka. Sesuaikan dengan alat rumah sakit dan minta persetujuan Sp.PK sebelum diaktifkan.";

export const LAB_INTENSIF_SEED: readonly PemeriksaanIntensif[] = [
  {
    kode: "AGD",
    nama: "Analisa Gas Darah",
    kategori: "Analisa Gas Darah",
    spesimen: "Darah arteri (heparin)",
    spesimenSnomed: "122552005",
    metode: "Alat analisa gas darah",
    waktuTunggu: "30 mnt",
    poct: true,
    keterangan: `Catat FiO₂ saat sampel diambil supaya rasio PaO₂:FiO₂ bisa dihitung. ${BELUM_DISAHKAN}`,
    loincCode: "24336-0",
    loincDisplay: "Gas panel - Arterial blood",
    parameters: [
      angka("pH", "", { rujukan: dewasa(7.35, 7.45), criticalLow: 7.2, criticalHigh: 7.6, loincCode: "2744-1", loincDisplay: "pH of Arterial blood" }),
      angka("pCO2", "mmHg", { rujukan: dewasa(35, 45), criticalLow: 20, criticalHigh: 65, loincCode: "2019-8", loincDisplay: "Carbon dioxide [Partial pressure] in Arterial blood" }),
      angka("pO2", "mmHg", { rujukan: dewasa(80, 100), criticalLow: 50, loincCode: "2703-7", loincDisplay: "Oxygen [Partial pressure] in Arterial blood" }),
      angka("HCO3", "mmol/L", { rujukan: dewasa(22, 26), loincCode: "1960-4", loincDisplay: "Bicarbonate [Moles/volume] in Arterial blood" }),
      angka("Base Excess", "mmol/L", { rujukan: dewasa(-2, 2), loincCode: "1925-7", loincDisplay: "Base excess in Arterial blood by calculation" }),
      angka("SaO2", "%", { rujukan: dewasa(95, 100), loincCode: "2708-6", loincDisplay: "Oxygen saturation in Arterial blood" }),
      angka("FiO2", "%"),
    ],
  },
  {
    kode: "LAKTAT",
    nama: "Laktat",
    kategori: "Kimia Klinik",
    spesimen: "Darah",
    spesimenSnomed: "119297000",
    metode: "Enzimatik",
    waktuTunggu: "30 mnt",
    poct: true,
    keterangan: BELUM_DISAHKAN,
    loincCode: "32693-4",
    loincDisplay: "Lactate [Moles/volume] in Blood",
    parameters: [angka("Laktat", "mmol/L", { rujukan: dewasa(0.5, 2.2), criticalHigh: 5, loincCode: "32693-4", loincDisplay: "Lactate [Moles/volume] in Blood" })],
  },
  {
    kode: "CAION",
    nama: "Kalsium Ion",
    kategori: "Kimia Klinik",
    spesimen: "Darah (heparin)",
    spesimenSnomed: "119297000",
    metode: "Elektrode selektif ion",
    waktuTunggu: "30 mnt",
    poct: true,
    keterangan: BELUM_DISAHKAN,
    loincCode: "1994-3",
    loincDisplay: "Calcium.ionized [Moles/volume] in Blood",
    parameters: [angka("Kalsium Ion", "mmol/L", { rujukan: dewasa(1.12, 1.3), criticalLow: 0.75, criticalHigh: 1.55, loincCode: "1994-3", loincDisplay: "Calcium.ionized [Moles/volume] in Blood" })],
  },
  {
    kode: "CA",
    nama: "Kalsium Total",
    kategori: "Kimia Klinik",
    spesimen: "Serum",
    spesimenSnomed: "119364003",
    metode: "Fotometri",
    waktuTunggu: "60 mnt",
    keterangan: BELUM_DISAHKAN,
    loincCode: "17861-6",
    loincDisplay: "Calcium [Mass/volume] in Serum or Plasma",
    parameters: [angka("Kalsium", "mg/dL", { rujukan: dewasa(8.5, 10.5), criticalLow: 6, criticalHigh: 13, loincCode: "17861-6", loincDisplay: "Calcium [Mass/volume] in Serum or Plasma" })],
  },
];
