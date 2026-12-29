export interface PoliBpjs {
  kode: string;
  nama: string;
}

export const SMF_POLI_MAP: Readonly<Record<string, PoliBpjs>> = {
  "Penyakit Dalam (Sp.PD)": { kode: "INT", nama: "Penyakit Dalam" },
  "Anak (Sp.A)": { kode: "ANA", nama: "Anak" },
  "Obstetri & Ginekologi (Sp.OG)": { kode: "OBG", nama: "Kebidanan & Kandungan" },
  "Bedah Umum (Sp.B)": { kode: "BED", nama: "Bedah" },
  "Jantung & Pembuluh Darah (Sp.JP)": { kode: "JAN", nama: "Jantung & Pembuluh Darah" },
  "Paru / Pulmonologi (Sp.P)": { kode: "PAR", nama: "Paru" },
  "Saraf / Neurologi (Sp.S)": { kode: "SAR", nama: "Saraf" },
  "Kedokteran Jiwa (Sp.KJ)": { kode: "JIW", nama: "Jiwa" },
  "Mata (Sp.M)": { kode: "MAT", nama: "Mata" },
  "THT-KL (Sp.THT-KL)": { kode: "THT", nama: "THT-KL" },
  "Kulit & Kelamin (Sp.DV)": { kode: "KK", nama: "Kulit & Kelamin" },
  "Anestesiologi (Sp.An)": { kode: "ANE", nama: "Anestesi" },
  "Radiologi (Sp.Rad)": { kode: "RAD", nama: "Radiologi" },
  "Patologi Klinik (Sp.PK)": { kode: "PK", nama: "Patologi Klinik" },
  "Patologi Anatomi (Sp.PA)": { kode: "PA", nama: "Patologi Anatomi" },
  "Mikrobiologi Klinik (Sp.MK)": { kode: "MIK", nama: "Mikrobiologi Klinik" },
  "Urologi (Sp.U)": { kode: "URO", nama: "Urologi" },
  "Orthopedi & Traumatologi (Sp.OT)": { kode: "ORT", nama: "Orthopedi" },
  "Bedah Saraf (Sp.BS)": { kode: "BDS", nama: "Bedah Saraf" },
  "Bedah Plastik (Sp.BP)": { kode: "BPL", nama: "Bedah Plastik" },
  "Rehabilitasi Medik (Sp.KFR)": { kode: "REH", nama: "Rehabilitasi Medik" },
  "Kedokteran Emergensi (Sp.EM)": { kode: "EMG", nama: "Kedokteran Emergensi" },
  "Gizi Klinik (Sp.GK)": { kode: "GIZ", nama: "Gizi Klinik" },
  "Forensik (Sp.F)": { kode: "FOR", nama: "Forensik" },
};

const SMF_DARI_KODE: Readonly<Record<string, string>> = {
  SpJP: "Jantung & Pembuluh Darah (Sp.JP)",
  SpPD: "Penyakit Dalam (Sp.PD)",
  SpA: "Anak (Sp.A)",
  SpOG: "Obstetri & Ginekologi (Sp.OG)",
  SpB: "Bedah Umum (Sp.B)",
  SpAn: "Anestesiologi (Sp.An)",
  SpS: "Saraf / Neurologi (Sp.S)",
  SpM: "Mata (Sp.M)",
  SpEM: "Kedokteran Emergensi (Sp.EM)",
  SpKK: "Kulit & Kelamin (Sp.DV)",
  SpKJ: "Kedokteran Jiwa (Sp.KJ)",
  SpPK: "Patologi Klinik (Sp.PK)",
  SpRad: "Radiologi (Sp.Rad)",
  SpTHT: "THT-KL (Sp.THT-KL)",
  SpU: "Urologi (Sp.U)",
};

export const resolvePoliBpjs = (spesialistik: string | null | undefined): PoliBpjs | null =>
  (spesialistik && SMF_POLI_MAP[spesialistik]) || null;

export const spesialistikDokter = ({ spesialistik, spesialisKode }: {
  spesialistik: string | null;
  spesialisKode: string | null | undefined;
}): string | null => spesialistik || (spesialisKode && SMF_DARI_KODE[spesialisKode]) || null;
