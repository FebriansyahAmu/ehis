import { AWALAN_TULIS } from "@/lib/schemas/audit/aksesRekamMedis";

const LABEL_BAGIAN: Record<string, string> = {
  kunjungan: "Data kunjungan",
  "identitas-pasien": "Identitas pasien",
  "jejak-akses:pasien": "Jejak akses pasien",
  "jejak-akses:pegawai": "Jejak akses pegawai",
  "jejak-akses:darurat": "Daftar akses darurat",
  "akses-darurat": "Pencarian akses darurat",
  cppt: "CPPT",
  observasi: "TTV",
  diagnosa: "Diagnosa",
  prosedur: "Prosedur",
  tindakan: "Tindakan",
  resep: "Resep",
  lab: "Laboratorium",
  rad: "Radiologi",
  farmasi: "Farmasi",
  "lacak-batch": "Daftar pasien per batch",
  "papan-intensif": "Papan bed perawatan intensif",
  triase: "Triase",
  "asuhan-keperawatan": "Keperawatan",
  "resume-medik": "Resume medik",
  mar: "MAR",
  "care-plan": "Care plan",
  konsultasi: "Konsultasi",
  billing: "Tagihan",
  "eklaim-klaim": "Klaim E-Klaim",
  "eklaim-cetak": "Cetak klaim E-Klaim",
  "eklaim-berkas": "Berkas klaim E-Klaim",
};

export function labelBagian(d: string): string {
  if (d.startsWith(AWALAN_TULIS)) return `Menulis: ${labelBagian(d.slice(AWALAN_TULIS.length))}`;
  const known = LABEL_BAGIAN[d];
  if (known) return known;
  const s = d.replace(/[-_:]/g, " ").trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : d;
}
