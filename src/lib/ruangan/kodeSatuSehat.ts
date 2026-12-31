import type { JenisRuangan } from "./jenisRuangan";

export const DAFTAR_KODE = {
  kemenkes: "http://terminology.kemkes.go.id/CodeSystem/location-type",
  hl7: "http://terminology.hl7.org/CodeSystem/v3-RoleCode",
} as const;
export type DaftarKode = keyof typeof DAFTAR_KODE;

export interface KodeRuangan {
  daftar: DaftarKode;
  kode: string;
  nama: string;
}

const kemenkes = (kode: string, nama: string): KodeRuangan => ({ daftar: "kemenkes", kode, nama });
const hl7 = (kode: string, nama: string): KodeRuangan => ({ daftar: "hl7", kode, nama });

const UNIT_RAWAT = hl7("HU", "Hospital unit");
const UNIT_INTENSIF = hl7("ICU", "Intensive care unit");

const KODE_JENIS: Record<JenisRuangan, readonly KodeRuangan[]> = {
  ICU: [kemenkes("RT0007", "Ruang Perawatan Intensif Umum (ICU)"), UNIT_INTENSIF],
  HCU: [kemenkes("RT0013", "High Care Unit (HCU)")],
  ICCU: [kemenkes("RT0014", "Intensive Cardiology Care Unit (ICCU)"), hl7("CCU", "Coronary care unit")],
  NICU: [kemenkes("RT0012", "Ruangan Perawatan Intensif Neonatus(NICU)"), hl7("PEDNICU", "Pediatric neonatal intensive care unit")],
  PICU: [kemenkes("RT0011", "Ruangan Perawatan Intensif Pediatrik (PICU)"), hl7("PEDICU", "Pediatric intensive care unit")],
  Intensif_Lain: [kemenkes("RT0009", "Ruang Perawatan Intensif"), UNIT_INTENSIF],
  Isolasi: [kemenkes("RT0018", "Ruangan Perawatan Isolasi"), UNIT_RAWAT],
  Rawat_Inap: [kemenkes("RT0016", "Ruang Rawat Inap"), UNIT_RAWAT],
  IGD: [kemenkes("RT0006", "Instalasi Gawat Darurat"), hl7("ER", "Emergency room")],
  OK: [kemenkes("RT0025", "Ruang Operasi")],
  Rawat_Jalan: [hl7("OF", "Outpatient facility")],
  Laboratorium: [hl7("HLAB", "hospital laboratory")],
  Radiologi: [hl7("HRAD", "radiology unit")],
  Farmasi: [hl7("PHARM", "Pharmacy")],
  Gudang_Farmasi: [],
  Gudang: [],
  Troli_Emergensi: [],
  Stok_Ruangan: [],
  Penunjang: [],
};

const dikenal = (jenis: string): jenis is JenisRuangan => Object.hasOwn(KODE_JENIS, jenis);

export const kodeRuangan = (jenis: string): readonly KodeRuangan[] => (dikenal(jenis) ? KODE_JENIS[jenis] : []);
