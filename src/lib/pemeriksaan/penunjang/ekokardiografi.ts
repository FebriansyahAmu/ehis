// Ekokardiografi transtorakal — rentang normal ASE/EACVI Chamber Quantification (2015), parameter
// diastolik ASE/EACVI 2016 (E/e' rata-rata > 14, e' septal < 7 / lateral < 10 cm/dtk, TR > 2,8 m/dtk,
// LAVI > 34 mL/m²) — grade diastolik DIPILIH pemeriksa (EHIS hanya menghitung jumlah kriteria),
// estimasi RAP dari VCI (ASE 2010), kategori LVEF Universal Definition of Heart Failure (2021).

import type { FormPenunjang, Isian, KonteksPasien, Opsi, Turunan } from "./katalogTipe";
import { angka, daftar, fmt, kalimat, kalimatBerlabel, labelOpsi, paragraf, sebut, sebutMulti, sebutPilih, teks } from "./bantu";

const MODUS: Opsi[] = [
  { v: "tte", label: "TTE lengkap" }, { v: "fokus", label: "Fokus (FoCUS / POCUS)" }, { v: "tee", label: "TEE" },
];
const KUALITAS: Opsi[] = [
  { v: "baik", label: "Baik", nada: "normal" }, { v: "cukup", label: "Cukup", nada: "normal" }, { v: "terbatas", label: "Terbatas", nada: "waspada" },
];
const METODE_EF: Opsi[] = [
  { v: "simpson", label: "Simpson biplane" }, { v: "teichholz", label: "Teichholz" }, { v: "visual", label: "Visual" },
];
const GERAK: Opsi[] = [
  { v: "normal", label: "Normokinetik", nada: "normal" },
  { v: "hipo_regional", label: "Hipokinetik regional", nada: "abnormal" },
  { v: "hipo_global", label: "Hipokinetik global", nada: "abnormal" },
  { v: "akinetik", label: "Akinetik regional", nada: "abnormal" },
  { v: "diskinetik", label: "Diskinetik / aneurisma", nada: "abnormal" },
];
const DIASTOLIK: Opsi[] = [
  { v: "normal", label: "Normal", nada: "normal" },
  { v: "g1", label: "Grade I", nada: "waspada" },
  { v: "g2", label: "Grade II", nada: "abnormal" },
  { v: "g3", label: "Grade III", nada: "abnormal" },
  { v: "indeterminate", label: "Tidak dapat ditentukan", nada: "waspada" },
];
const KOLAPS: Opsi[] = [
  { v: "gt50", label: "> 50%", nada: "normal" }, { v: "lt50", label: "< 50%", nada: "waspada" }, { v: "tidak", label: "Tidak kolaps", nada: "abnormal" },
];
const KATUP: Opsi[] = [
  { v: "normal", label: "Normal", nada: "normal" },
  { v: "s_ringan", label: "Stenosis ringan", nada: "waspada" }, { v: "s_sedang", label: "Stenosis sedang", nada: "abnormal" }, { v: "s_berat", label: "Stenosis berat", nada: "abnormal" },
  { v: "r_ringan", label: "Regurgitasi ringan", nada: "waspada" }, { v: "r_sedang", label: "Regurgitasi sedang", nada: "abnormal" }, { v: "r_berat", label: "Regurgitasi berat", nada: "abnormal" },
  { v: "prolaps", label: "Prolaps", nada: "waspada" }, { v: "prostetik", label: "Katup prostetik", nada: "info" },
];
const EFUSI: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada", nada: "normal" }, { v: "minimal", label: "Minimal", nada: "waspada" },
  { v: "sedang", label: "Sedang", nada: "abnormal" }, { v: "berat", label: "Berat", nada: "abnormal" },
];
const TAMPONADE: Opsi[] = [{ v: "tidak", label: "Tidak ada tanda", nada: "normal" }, { v: "ada", label: "Tanda tamponade", nada: "kritis" }];

const KATUP_KEY = [["mitral", "Mitral"], ["aorta", "Aorta"], ["trikuspid", "Trikuspid"], ["pulmonal", "Pulmonal"]] as const;

export function kategoriLvef(ef: number): { label: string; nada: Turunan["nada"] } {
  if (ef <= 40) return { label: "Berkurang (HFrEF ≤ 40%)", nada: "abnormal" };
  if (ef < 50) return { label: "Sedikit berkurang (41–49%)", nada: "waspada" };
  return { label: "Terjaga (≥ 50%)", nada: "normal" };
}

/** Estimasi tekanan atrium kanan (mmHg) dari diameter & kolaps VCI — ASE 2010. */
export function estimasiRap(diameterMm: number, kolaps: string): number | undefined {
  if (!kolaps) return undefined;
  const lebar = diameterMm > 21;
  if (!lebar && kolaps === "gt50") return 3;
  if (lebar && kolaps !== "gt50") return 15;
  return 8;
}

function hitung(d: Isian, k: KonteksPasien): Turunan[] {
  const out: Turunan[] = [];
  const ef = angka(d, "lvef");
  if (ef !== undefined) {
    const c = kategoriLvef(ef);
    out.push({ label: "LVEF", nilai: `${fmt(ef)}% · ${c.label}`, nada: c.nada, ket: `Normal ASE ${k.jk === "P" ? "54–74%" : k.jk === "L" ? "52–72%" : "52–72% (L) / 54–74% (P)"}.` });
  }
  const e = angka(d, "e");
  const a = angka(d, "a");
  const es = angka(d, "e_septal");
  const el = angka(d, "e_lateral");
  if (e !== undefined && a !== undefined && a > 0) out.push({ label: "E/A", nilai: fmt(e / a, 2), nada: "info" });
  const eAksen = es !== undefined && el !== undefined ? (es + el) / 2 : es ?? el;
  let rasioEe: number | undefined;
  if (e !== undefined && eAksen) {
    rasioEe = e / eAksen;
    out.push({ label: "E/e' rata-rata", nilai: fmt(rasioEe, 1), nada: rasioEe > 14 ? "abnormal" : "normal", ket: es === undefined || el === undefined ? "Hanya satu e' — rata-rata lebih andal." : undefined });
  }
  const trv = angka(d, "trv");
  const lavi = angka(d, "lavi");
  const kriteria = [
    rasioEe !== undefined ? rasioEe > 14 : undefined,
    es !== undefined || el !== undefined ? (es !== undefined && es < 7) || (el !== undefined && el < 10) : undefined,
    trv !== undefined ? trv > 2.8 : undefined,
    lavi !== undefined ? lavi > 34 : undefined,
  ].filter((x): x is boolean => x !== undefined);
  if (kriteria.length >= 2) {
    const ab = kriteria.filter(Boolean).length;
    out.push({
      label: "Kriteria diastolik ASE 2016",
      nilai: `${ab} dari ${kriteria.length} abnormal`,
      nada: ab * 2 > kriteria.length ? "abnormal" : ab * 2 === kriteria.length ? "waspada" : "normal",
      ket: "Bila LVEF normal: > 50% abnormal = disfungsi diastolik; 50% = tidak dapat ditentukan. Tentukan grade di isian.",
    });
  }
  const ivc = angka(d, "ivc");
  const rap = ivc !== undefined ? estimasiRap(ivc, teks(d, "ivc_kolaps")) : undefined;
  if (rap !== undefined) out.push({ label: "Estimasi RAP", nilai: `${rap} mmHg`, nada: rap >= 15 ? "abnormal" : rap === 8 ? "waspada" : "normal" });
  if (trv !== undefined && rap !== undefined) {
    const pasp = 4 * trv * trv + rap;
    out.push({ label: "Estimasi PASP", nilai: `${fmt(pasp)} mmHg`, nada: trv > 2.8 ? "abnormal" : "normal", ket: trv > 2.8 ? "TR > 2,8 m/dtk — probabilitas hipertensi pulmonal perlu ditelaah." : undefined });
  }
  if (teks(d, "tamponade") === "ada") out.push({ label: "Perikardium", nilai: "Tanda tamponade", nada: "kritis", ket: "Lapor DPJP segera — pertimbangkan perikardiosentesis." });
  return out;
}

function ringkas(d: Isian): string {
  const ef = angka(d, "lvef");
  return paragraf(
    kalimat(sebutPilih(d, "modus", MODUS), sebutPilih(d, "kualitas", KUALITAS, "kualitas citra ")),
    kalimatBerlabel(
      "Ventrikel kiri",
      ef !== undefined && `LVEF ${fmt(ef)}%${teks(d, "metode_ef") ? ` (${labelOpsi(METODE_EF, teks(d, "metode_ef"))})` : ""}`,
      sebut(d, "lvidd", "LVIDd", "mm"), sebut(d, "ivsd", "IVSd", "mm"), sebut(d, "lvpwd", "LVPWd", "mm"),
      sebutPilih(d, "gerak", GERAK, "gerak dinding ")?.concat(teks(d, "gerak_lokasi") ? ` (${teks(d, "gerak_lokasi")})` : ""),
    ),
    kalimatBerlabel(
      "Diastolik",
      sebut(d, "e", "E", "cm/dtk"), sebut(d, "a", "A", "cm/dtk"),
      sebut(d, "e_septal", "e' septal", "cm/dtk"), sebut(d, "e_lateral", "e' lateral", "cm/dtk"),
      sebut(d, "lavi", "LAVI", "mL/m²"), sebutPilih(d, "diastolik", DIASTOLIK, "fungsi diastolik "),
    ),
    kalimatBerlabel(
      "Jantung kanan",
      sebut(d, "tapse", "TAPSE", "mm"), sebut(d, "rv_basal", "RV basal", "mm"), sebut(d, "trv", "TR Vmax", "m/dtk", 1),
      sebut(d, "ivc", "VCI", "mm"), sebutPilih(d, "ivc_kolaps", KOLAPS, "kolaps inspirasi "),
    ),
    kalimatBerlabel("Katup", ...KATUP_KEY.map(([key, label]) => daftar(d, `katup_${key}`).length > 0 && `${label.toLowerCase()} ${sebutMulti(d, `katup_${key}`, KATUP)}`)),
    kalimat(sebutPilih(d, "efusi", EFUSI, "efusi perikardium "), teks(d, "tamponade") === "ada" && "tanda tamponade"),
    teks(d, "catatan"),
  );
}

const lvNormal = (l: { min: number; max: number }, p: { min: number; max: number }) => (k: KonteksPasien) =>
  k.jk === "P" ? p : k.jk === "L" ? l : undefined;

export const FORM_EKOKARDIOGRAFI: FormPenunjang = {
  jenis: "Ekokardiografi",
  judul: "Ekokardiografi",
  singkat: "Ekokardiografi",
  deskripsi: "Dimensi & fungsi ventrikel, diastolik, jantung kanan, katup, perikardium — TTE lengkap atau fokus.",
  acuan: [
    "ASE/EACVI — Chamber Quantification (2015)",
    "ASE/EACVI — LV Diastolic Function (2016)",
    "Universal Definition & Classification of Heart Failure (2021)",
  ],
  seksi: [
    {
      id: "modus",
      judul: "Modus & kualitas",
      isian: [
        { key: "modus", label: "Modus", tipe: "pilih", lebar: 3, opsi: MODUS },
        { key: "kualitas", label: "Kualitas citra", tipe: "pilih", lebar: 3, opsi: KUALITAS },
      ],
    },
    {
      id: "lv",
      judul: "Ventrikel kiri",
      isian: [
        { key: "lvef", label: "LVEF", tipe: "angka", satuan: "%", min: 5, max: 90, lebar: 2, normal: lvNormal({ min: 52, max: 72 }, { min: 54, max: 74 }) },
        { key: "metode_ef", label: "Metode", tipe: "pilih", lebar: 4, opsi: METODE_EF },
        { key: "lvidd", label: "LVIDd", tipe: "angka", satuan: "mm", min: 20, max: 95, normal: lvNormal({ min: 42, max: 58.4 }, { min: 37.8, max: 52.2 }) },
        { key: "ivsd", label: "IVSd", tipe: "angka", satuan: "mm", min: 3, max: 35, normal: lvNormal({ min: 6, max: 10 }, { min: 6, max: 9 }) },
        { key: "lvpwd", label: "LVPWd", tipe: "angka", satuan: "mm", min: 3, max: 35, normal: lvNormal({ min: 6, max: 10 }, { min: 6, max: 9 }) },
        { key: "gerak", label: "Gerak dinding", tipe: "pilih", lebar: 6, opsi: GERAK },
        { key: "gerak_lokasi", label: "Segmen terlibat", tipe: "teks", lebar: 6, maks: 160, placeholder: "Mis. anteroseptal mid-apikal (segmen 8, 14)", tampil: (d) => ["hipo_regional", "akinetik", "diskinetik"].includes(teks(d, "gerak")) },
      ],
    },
    {
      id: "diastolik",
      judul: "Fungsi diastolik",
      isian: [
        { key: "e", label: "Mitral E", tipe: "angka", satuan: "cm/dtk", min: 10, max: 250 },
        { key: "a", label: "Mitral A", tipe: "angka", satuan: "cm/dtk", min: 10, max: 250 },
        { key: "lavi", label: "LAVI", tipe: "angka", satuan: "mL/m²", min: 5, max: 200, normal: { max: 34 } },
        { key: "e_septal", label: "e' septal", tipe: "angka", satuan: "cm/dtk", min: 1, max: 25, desimal: 1, normal: { min: 7 } },
        { key: "e_lateral", label: "e' lateral", tipe: "angka", satuan: "cm/dtk", min: 1, max: 30, desimal: 1, normal: { min: 10 } },
        { key: "diastolik", label: "Kesimpulan diastolik", tipe: "pilih", lebar: 6, opsi: DIASTOLIK },
      ],
    },
    {
      id: "kanan",
      judul: "Jantung kanan & hemodinamik",
      isian: [
        { key: "tapse", label: "TAPSE", tipe: "angka", satuan: "mm", min: 3, max: 45, normal: { min: 17 } },
        { key: "rv_basal", label: "Diameter basal RV", tipe: "angka", satuan: "mm", min: 15, max: 80, normal: { max: 41 } },
        { key: "trv", label: "TR Vmax", tipe: "angka", satuan: "m/dtk", min: 0.5, max: 7, desimal: 1, normal: { max: 2.8 } },
        { key: "ivc", label: "Diameter VCI", tipe: "angka", satuan: "mm", min: 3, max: 45, normal: { max: 21 } },
        { key: "ivc_kolaps", label: "Kolaps inspirasi VCI", tipe: "pilih", lebar: 4, opsi: KOLAPS },
      ],
    },
    {
      id: "katup",
      judul: "Katup",
      isian: KATUP_KEY.map(([key, label]) => ({
        key: `katup_${key}`, label, tipe: "multi" as const, eksklusif: "normal", lebar: 6 as const,
        opsi: key === "mitral" ? KATUP : KATUP.filter((o) => o.v !== "prolaps"),
      })),
    },
    {
      id: "perikard",
      judul: "Perikardium & lain-lain",
      isian: [
        { key: "efusi", label: "Efusi perikardium", tipe: "pilih", lebar: 3, opsi: EFUSI },
        { key: "tamponade", label: "Tamponade", tipe: "pilih", lebar: 3, opsi: TAMPONADE, tampil: (d) => !!teks(d, "efusi") && teks(d, "efusi") !== "tidak_ada" },
        { key: "catatan", label: "Temuan lain", tipe: "teks", lebar: 6, baris: 2, maks: 1000, placeholder: "Trombus, vegetasi, massa, diseksi aorta, dll." },
      ],
    },
  ],
  hitung,
  ringkas: (d) => ringkas(d),
};
