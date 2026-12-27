export const AGAMA: readonly string[] = ["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu", "Yahudi", "Lainnya"];

export const PROFESI: readonly string[] = [
  "Dokter",
  "Dokter Gigi",
  "Dokter Spesialis",
  "Perawat",
  "Bidan",
  "Apoteker",
  "Tenaga Teknis Kefarmasian",
  "Ahli Teknologi Lab Medik",
  "Analis Laboratorium",
  "Radiografer",
  "Nutrisionis",
  "Fisioterapis",
  "Tenaga Kesehatan Lainnya",
  "Administrator",
  "Non-Tenaga Kesehatan",
];

export const SPESIALISTIK: readonly string[] = [
  "Penyakit Dalam (Sp.PD)",
  "Anak (Sp.A)",
  "Obstetri & Ginekologi (Sp.OG)",
  "Bedah Umum (Sp.B)",
  "Jantung & Pembuluh Darah (Sp.JP)",
  "Paru / Pulmonologi (Sp.P)",
  "Saraf / Neurologi (Sp.S)",
  "Kedokteran Jiwa (Sp.KJ)",
  "Mata (Sp.M)",
  "THT-KL (Sp.THT-KL)",
  "Kulit & Kelamin (Sp.DV)",
  "Anestesiologi (Sp.An)",
  "Radiologi (Sp.Rad)",
  "Patologi Klinik (Sp.PK)",
  "Patologi Anatomi (Sp.PA)",
  "Mikrobiologi Klinik (Sp.MK)",
  "Urologi (Sp.U)",
  "Orthopedi & Traumatologi (Sp.OT)",
  "Bedah Saraf (Sp.BS)",
  "Bedah Plastik (Sp.BP)",
  "Rehabilitasi Medik (Sp.KFR)",
  "Kedokteran Emergensi (Sp.EM)",
  "Gizi Klinik (Sp.GK)",
  "Forensik (Sp.F)",
];

const PROFESI_SPESIALIS = "Dokter Spesialis";

export const wajibSpesialistik = (profesi: string): boolean => profesi === PROFESI_SPESIALIS;
