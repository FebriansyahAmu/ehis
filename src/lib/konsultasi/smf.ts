export interface Smf {
  id: string;
  nama: string;
  singkatan: string;
  spesialistik: string;
}

const BEDAH = "Bedah Umum (Sp.B)";
const PENYAKIT_DALAM = "Penyakit Dalam (Sp.PD)";

export const SMF_LIST: readonly Smf[] = [
  { id: "ipd", singkatan: "IPD", nama: "Penyakit Dalam", spesialistik: PENYAKIT_DALAM },
  { id: "bedah", singkatan: "BDH", nama: "Bedah Umum", spesialistik: BEDAH },
  { id: "kardio", singkatan: "KAR", nama: "Kardiologi", spesialistik: "Jantung & Pembuluh Darah (Sp.JP)" },
  { id: "neuro", singkatan: "NEU", nama: "Neurologi", spesialistik: "Saraf / Neurologi (Sp.S)" },
  { id: "obgyn", singkatan: "OBG", nama: "Obstetri & Ginekologi", spesialistik: "Obstetri & Ginekologi (Sp.OG)" },
  { id: "anak", singkatan: "ANK", nama: "Anak (Pediatri)", spesialistik: "Anak (Sp.A)" },
  { id: "tht", singkatan: "THT", nama: "THT – Kepala Leher", spesialistik: "THT-KL (Sp.THT-KL)" },
  { id: "mata", singkatan: "MAT", nama: "Mata (Oftalmologi)", spesialistik: "Mata (Sp.M)" },
  { id: "kulit", singkatan: "KUL", nama: "Kulit & Kelamin", spesialistik: "Kulit & Kelamin (Sp.DV)" },
  { id: "urologi", singkatan: "URO", nama: "Urologi", spesialistik: "Urologi (Sp.U)" },
  { id: "anestesi", singkatan: "ANE", nama: "Anestesiologi & Terapi Intensif", spesialistik: "Anestesiologi (Sp.An)" },
  { id: "psikiatri", singkatan: "PSI", nama: "Kedokteran Jiwa (Psikiatri)", spesialistik: "Kedokteran Jiwa (Sp.KJ)" },
  { id: "em", singkatan: "EM", nama: "Emergency Medicine", spesialistik: "Kedokteran Emergensi (Sp.EM)" },
  { id: "pk", singkatan: "PK", nama: "Patologi Klinik", spesialistik: "Patologi Klinik (Sp.PK)" },
  { id: "radiologi", singkatan: "RAD", nama: "Radiologi", spesialistik: "Radiologi (Sp.Rad)" },
  { id: "paru", singkatan: "PAR", nama: "Paru", spesialistik: "Paru / Pulmonologi (Sp.P)" },
  { id: "ortho", singkatan: "ORT", nama: "Ortopedi & Traumatologi", spesialistik: "Orthopedi & Traumatologi (Sp.OT)" },
  { id: "bedigif", singkatan: "BDG", nama: "Bedah Digestif", spesialistik: BEDAH },
  { id: "btkvs", singkatan: "BTV", nama: "Bedah Thorax & Kardiovaskular", spesialistik: BEDAH },
  { id: "bsaraf", singkatan: "BSF", nama: "Bedah Saraf (Neurosurgery)", spesialistik: "Bedah Saraf (Sp.BS)" },
  { id: "bplastik", singkatan: "BPL", nama: "Bedah Plastik & Rekonstruksi", spesialistik: "Bedah Plastik (Sp.BP)" },
  { id: "rm", singkatan: "RM", nama: "Rehabilitasi Medik", spesialistik: "Rehabilitasi Medik (Sp.KFR)" },
  { id: "gizi", singkatan: "GIZ", nama: "Gizi Klinik", spesialistik: "Gizi Klinik (Sp.GK)" },
  { id: "onko", singkatan: "ONK", nama: "Onkologi Medik", spesialistik: PENYAKIT_DALAM },
];

export const cariSmf = (id: string): Smf | null => SMF_LIST.find((smf) => smf.id === id) ?? null;
