import { kataDari } from "@/lib/alergi/ejaan";

export interface SaranParameter {
  nama: string;
  satuan: string;
}

const KALIUM: SaranParameter = { nama: "Kalium", satuan: "mmol/L" };
const KREATININ: SaranParameter = { nama: "Kreatinin", satuan: "mg/dL" };
const NADI: SaranParameter = { nama: "Nadi", satuan: "x/menit" };
const TEKANAN: SaranParameter = { nama: "Tekanan darah sistolik", satuan: "mmHg" };
const GLUKOSA: SaranParameter = { nama: "Glukosa darah", satuan: "mg/dL" };

const SARAN: readonly { zat: readonly string[]; parameter: readonly SaranParameter[] }[] = [
  { zat: ["heparin"], parameter: [{ nama: "aPTT", satuan: "detik" }, { nama: "Trombosit", satuan: "10³/µL" }] },
  { zat: ["warfarin"], parameter: [{ nama: "INR", satuan: "" }] },
  { zat: ["furosemid"], parameter: [KALIUM, KREATININ, { nama: "Produksi urine", satuan: "ml/24 jam" }] },
  { zat: ["spironolakton", "kaptopril", "lisinopril", "enalapril", "ramipril"], parameter: [KALIUM, KREATININ, TEKANAN] },
  { zat: ["kalium klorida", "ksr", "kcl"], parameter: [KALIUM] },
  { zat: ["bisoprolol", "karvedilol", "metoprolol", "atenolol", "propranolol"], parameter: [NADI, TEKANAN] },
  { zat: ["amlodipin", "nifedipin", "kandesartan", "valsartan"], parameter: [TEKANAN] },
  { zat: ["digoksin"], parameter: [{ nama: "Kadar digoksin", satuan: "ng/mL" }, NADI, KALIUM] },
  { zat: ["gentamisin", "amikasin"], parameter: [KREATININ, { nama: "Kadar lembah (trough)", satuan: "mcg/mL" }] },
  { zat: ["vankomisin"], parameter: [KREATININ, { nama: "Kadar vankomisin", satuan: "mcg/mL" }] },
  { zat: ["norepinefrin", "dobutamin", "dopamin", "epinefrin"], parameter: [{ nama: "MAP", satuan: "mmHg" }, NADI] },
  { zat: ["insulin", "metformin", "glimepirid", "glibenklamid", "gliklazid"], parameter: [GLUKOSA] },
  { zat: ["fenitoin"], parameter: [{ nama: "Kadar fenitoin", satuan: "mcg/mL" }] },
  { zat: ["midazolam", "propofol", "fentanil", "morfin"], parameter: [{ nama: "Laju napas", satuan: "x/menit" }, { nama: "Skor RASS", satuan: "" }] },
];

export function saranParameter(namaObat: string): readonly SaranParameter[] {
  const nama = ` ${kataDari(namaObat).join(" ")} `;
  return SARAN.find(({ zat }) => zat.some((z) => nama.includes(` ${kataDari(z).join(" ")} `)))?.parameter ?? [];
}
