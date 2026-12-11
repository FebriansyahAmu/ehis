// Spirometri — prosedur & grade kualitas ATS/ERS 2019; interpretasi ERS/ATS 2022 (Stanojevic dkk.):
// obstruksi = FEV1/FVC < LLN (z < −1,645); derajat dari z FEV1 (ringan −1,65 s.d. −2,5 · sedang
// −2,51 s.d. −4 · berat < −4); respons bronkodilator = perubahan > 10% NILAI PREDIKSI FEV1 atau FVC
// (menggantikan 12% + 200 mL). Tanpa z-score → rasio tetap < 0,70 (GOLD) sebagai cadangan.

import type { FormPenunjang, Isian, Opsi, Turunan } from "./katalogTipe";
import { angka, fmt, kalimat, kalimatBerlabel, paragraf, sebutPilih, teks } from "./bantu";

const REFERENSI: Opsi[] = [
  { v: "gli_global", label: "GLI Global 2022" },
  { v: "gli_2012", label: "GLI 2012" },
  { v: "pneumobile", label: "Pneumobile Indonesia" },
  { v: "lain", label: "Lainnya" },
];

const GRADE: Opsi[] = [
  { v: "A", label: "A", nada: "normal" }, { v: "B", label: "B", nada: "normal" }, { v: "C", label: "C", nada: "normal" },
  { v: "D", label: "D", nada: "waspada" }, { v: "E", label: "E", nada: "waspada" }, { v: "F", label: "F", nada: "abnormal" },
];

const INTERPRETASI: Opsi[] = [
  { v: "normal", label: "Normal", nada: "normal" },
  { v: "obstruksi", label: "Obstruksi", nada: "abnormal" },
  { v: "restriksi", label: "Kemungkinan restriksi", nada: "abnormal" },
  { v: "campuran", label: "Campuran", nada: "abnormal" },
  { v: "nonspesifik", label: "Pola nonspesifik", nada: "waspada" },
];

const DERAJAT: Opsi[] = [
  { v: "ringan", label: "Ringan", nada: "waspada" },
  { v: "sedang", label: "Sedang", nada: "abnormal" },
  { v: "berat", label: "Berat", nada: "abnormal" },
];

const denganBd = (d: Isian) => teks(d, "bd") === "ya";

/** Derajat ERS/ATS 2022 dari z-score. */
export function derajatZ(z: number): "normal" | "ringan" | "sedang" | "berat" {
  if (z >= -1.645) return "normal";
  if (z >= -2.5) return "ringan";
  if (z >= -4) return "sedang";
  return "berat";
}

/** Respons bronkodilator ERS/ATS 2022: Δ (L) / prediksi (L) × 100 > 10%. */
export function responsBd(pre: number, post: number, prediksi: number): number | null {
  if (!(prediksi > 0)) return null;
  return ((post - pre) / prediksi) * 100;
}

function hitung(d: Isian): Turunan[] {
  const out: Turunan[] = [];
  const fev1 = angka(d, "fev1_pre");
  const fvc = angka(d, "fvc_pre");
  const fev1Pred = angka(d, "fev1_pred");
  const fvcPred = angka(d, "fvc_pred");
  const zRasio = angka(d, "z_rasio");
  const zFev1 = angka(d, "z_fev1");

  if (fev1 !== undefined && fvc !== undefined && fvc > 0) {
    const rasio = fev1 / fvc;
    const obstruksi = zRasio !== undefined ? zRasio < -1.645 : rasio < 0.7;
    out.push({
      label: "FEV1/FVC pra-BD",
      nilai: `${fmt(rasio * 100, 1)}%${zRasio !== undefined ? ` · z ${fmt(zRasio, 2)}` : ""}`,
      nada: obstruksi ? "abnormal" : "normal",
      ket: zRasio !== undefined ? "Obstruksi bila z < −1,645 (di bawah LLN)." : "Tanpa z-score: memakai rasio tetap < 0,70 (GOLD).",
    });
  }
  if (fev1 !== undefined && fev1Pred) {
    const p = (fev1 / fev1Pred) * 100;
    out.push({ label: "FEV1 % prediksi", nilai: `${fmt(p)}%`, nada: p >= 80 ? "normal" : "waspada" });
  }
  if (fvc !== undefined && fvcPred) {
    const p = (fvc / fvcPred) * 100;
    out.push({ label: "FVC % prediksi", nilai: `${fmt(p)}%`, nada: p >= 80 ? "normal" : "waspada" });
  }
  if (zFev1 !== undefined) {
    const dz = derajatZ(zFev1);
    out.push({ label: "Derajat (z FEV1)", nilai: dz === "normal" ? "Dalam batas normal" : dz.charAt(0).toUpperCase() + dz.slice(1), nada: dz === "normal" ? "normal" : dz === "ringan" ? "waspada" : "abnormal" });
  }

  if (denganBd(d)) {
    const post1 = angka(d, "fev1_post");
    const postC = angka(d, "fvc_post");
    const r1 = fev1 !== undefined && post1 !== undefined && fev1Pred ? responsBd(fev1, post1, fev1Pred) : null;
    const rC = fvc !== undefined && postC !== undefined && fvcPred ? responsBd(fvc, postC, fvcPred) : null;
    if (r1 !== null || rC !== null) {
      const positif = (r1 ?? 0) > 10 || (rC ?? 0) > 10;
      out.push({
        label: "Respons bronkodilator",
        nilai: [r1 !== null && `FEV1 ${r1 >= 0 ? "+" : ""}${fmt(r1, 1)}%`, rC !== null && `FVC ${rC >= 0 ? "+" : ""}${fmt(rC, 1)}%`].filter(Boolean).join(" · "),
        nada: positif ? "abnormal" : "normal",
        ket: `${positif ? "Bermakna" : "Tidak bermakna"} — ambang > 10% nilai prediksi (ERS/ATS 2022).`,
      });
    }
    if (post1 !== undefined && postC !== undefined && postC > 0) {
      const rasioPost = post1 / postC;
      const gold = rasioPost < 0.7 && fev1Pred
        ? (() => { const p = (post1 / fev1Pred) * 100; return p >= 80 ? "GOLD 1" : p >= 50 ? "GOLD 2" : p >= 30 ? "GOLD 3" : "GOLD 4"; })()
        : null;
      out.push({
        label: "FEV1/FVC pasca-BD",
        nilai: `${fmt(rasioPost * 100, 1)}%${gold ? ` · ${gold}` : ""}`,
        nada: rasioPost < 0.7 ? "abnormal" : "normal",
        ket: gold ? "Klasifikasi GOLD hanya bila klinis PPOK (rasio pasca-BD < 0,70)." : undefined,
      });
    }
  }
  return out;
}

function ringkas(d: Isian): string {
  const fev1 = angka(d, "fev1_pre");
  const fvc = angka(d, "fvc_pre");
  const rasio = fev1 !== undefined && fvc ? fev1 / fvc : undefined;
  return paragraf(
    kalimat(
      sebutPilih(d, "grade", GRADE, "kualitas uji grade "),
      sebutPilih(d, "referensi", REFERENSI, "nilai prediksi "),
    ),
    kalimatBerlabel(
      "Pra-bronkodilator",
      fev1 !== undefined && `FEV1 ${fmt(fev1, 2)} L${angka(d, "fev1_pred") ? ` (${fmt((fev1 / angka(d, "fev1_pred")!) * 100)}% prediksi)` : ""}`,
      fvc !== undefined && `FVC ${fmt(fvc, 2)} L${angka(d, "fvc_pred") ? ` (${fmt((fvc / angka(d, "fvc_pred")!) * 100)}% prediksi)` : ""}`,
      rasio !== undefined && `FEV1/FVC ${fmt(rasio * 100, 1)}%`,
      angka(d, "pef") !== undefined && `PEF ${fmt(angka(d, "pef")!, 2)} L/dtk`,
    ),
    denganBd(d)
      ? kalimatBerlabel(
          `Pasca-bronkodilator${teks(d, "bd_obat") ? ` (${teks(d, "bd_obat")})` : ""}`,
          angka(d, "fev1_post") !== undefined && `FEV1 ${fmt(angka(d, "fev1_post")!, 2)} L`,
          angka(d, "fvc_post") !== undefined && `FVC ${fmt(angka(d, "fvc_post")!, 2)} L`,
        )
      : "",
    kalimat(sebutPilih(d, "interpretasi", INTERPRETASI, "kesan "), sebutPilih(d, "derajat", DERAJAT, "derajat ")),
    teks(d, "catatan"),
  );
}

export const FORM_SPIROMETRI: FormPenunjang = {
  jenis: "Spirometri",
  judul: "Spirometri",
  singkat: "Spirometri",
  deskripsi: "Volume & aliran paru pra/pasca bronkodilator dengan interpretasi berbasis LLN/z-score.",
  acuan: [
    "ATS/ERS — Standardization of Spirometry 2019 Update",
    "ERS/ATS Technical Standard on Interpretive Strategies (2022)",
    "GOLD Report — klasifikasi PPOK",
  ],
  seksi: [
    {
      id: "teknis",
      judul: "Teknis & acuan",
      isian: [
        { key: "referensi", label: "Persamaan nilai prediksi", tipe: "pilih", lebar: 6, opsi: REFERENSI },
        { key: "grade", label: "Grade kualitas (ATS/ERS 2019)", tipe: "pilih", lebar: 6, opsi: GRADE, bantuan: "A–C dapat dipakai; D–E interpretasi hati-hati; F tidak dapat dinilai." },
      ],
    },
    {
      id: "pre",
      judul: "Pra-bronkodilator",
      ket: "Isi nilai prediksi agar % prediksi & respons bronkodilator terhitung.",
      isian: [
        { key: "fev1_pre", label: "FEV1", tipe: "angka", satuan: "L", min: 0.1, max: 10, desimal: 2 },
        { key: "fev1_pred", label: "FEV1 prediksi", tipe: "angka", satuan: "L", min: 0.1, max: 10, desimal: 2 },
        { key: "z_fev1", label: "z-score FEV1", tipe: "angka", min: -10, max: 5, desimal: 2, normal: { min: -1.645 } },
        { key: "fvc_pre", label: "FVC", tipe: "angka", satuan: "L", min: 0.1, max: 12, desimal: 2 },
        { key: "fvc_pred", label: "FVC prediksi", tipe: "angka", satuan: "L", min: 0.1, max: 12, desimal: 2 },
        { key: "z_rasio", label: "z-score FEV1/FVC", tipe: "angka", min: -10, max: 5, desimal: 2, normal: { min: -1.645 } },
        { key: "pef", label: "PEF", tipe: "angka", satuan: "L/dtk", min: 0.5, max: 20, desimal: 2 },
      ],
    },
    {
      id: "post",
      judul: "Pasca-bronkodilator",
      isian: [
        { key: "bd", label: "Uji bronkodilator", tipe: "pilih", lebar: 3, opsi: [{ v: "ya", label: "Dilakukan" }, { v: "tidak", label: "Tidak dilakukan" }] },
        { key: "bd_obat", label: "Obat & dosis", tipe: "teks", lebar: 3, maks: 120, placeholder: "Salbutamol 400 mcg MDI + spacer", tampil: denganBd },
        { key: "fev1_post", label: "FEV1 pasca-BD", tipe: "angka", satuan: "L", min: 0.1, max: 10, desimal: 2, lebar: 3, tampil: denganBd },
        { key: "fvc_post", label: "FVC pasca-BD", tipe: "angka", satuan: "L", min: 0.1, max: 12, desimal: 2, lebar: 3, tampil: denganBd },
      ],
    },
    {
      id: "kesan",
      judul: "Interpretasi",
      isian: [
        { key: "interpretasi", label: "Pola", tipe: "pilih", lebar: 6, opsi: INTERPRETASI, bantuan: "Restriksi perlu dikonfirmasi dengan volume paru (TLC)." },
        { key: "derajat", label: "Derajat", tipe: "pilih", lebar: 6, opsi: DERAJAT, tampil: (d) => !!teks(d, "interpretasi") && teks(d, "interpretasi") !== "normal" },
        { key: "catatan", label: "Catatan tambahan", tipe: "teks", lebar: 6, baris: 2, maks: 1000 },
      ],
    },
  ],
  hitung: (d) => hitung(d),
  ringkas: (d) => ringkas(d),
};
