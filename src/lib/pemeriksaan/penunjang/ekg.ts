// EKG 12 sadapan — struktur laporan mengikuti AHA/ACCF/HRS "Recommendations for the Standardization
// and Interpretation of the ECG" (2007–2009): teknis → irama & laju → aksis → gelombang P/PR → QRS →
// ST/T/U → QT/QTc → konduksi & hipertrofi → perbandingan. Kriteria elevasi ST = Fourth Universal
// Definition of MI (2018). QTc memanjang > 450 ms (L) / > 460 ms (P); ≥ 500 ms risiko torsades.

import type { FormPenunjang, Isian, KonteksPasien, Opsi, Turunan } from "./katalogTipe";
import {
  SADAPAN, angka, daftar, fmt, kalimat, labelOpsi, paragraf, pasanganBersebelahan, regionSadapan,
  sebut, sebutMulti, sebutPilih, teks,
} from "./bantu";

const IRAMA: Opsi[] = [
  { v: "sinus", label: "Sinus", nada: "normal" },
  { v: "sinus_takikardia", label: "Sinus takikardia", nada: "waspada" },
  { v: "sinus_bradikardia", label: "Sinus bradikardia", nada: "waspada" },
  { v: "sinus_aritmia", label: "Sinus aritmia", nada: "normal" },
  { v: "fa", label: "Fibrilasi atrium", nada: "abnormal" },
  { v: "flutter", label: "Flutter atrium", nada: "abnormal" },
  { v: "svt", label: "Takikardia supraventrikular", nada: "abnormal" },
  { v: "junctional", label: "Irama junctional", nada: "abnormal" },
  { v: "idioventrikular", label: "Irama idioventrikular", nada: "abnormal" },
  { v: "vt", label: "Takikardia ventrikel", nada: "kritis" },
  { v: "vf", label: "Fibrilasi ventrikel", nada: "kritis" },
  { v: "asistol", label: "Asistol", nada: "kritis" },
  { v: "pacu", label: "Irama pacu (paced)", nada: "info" },
];

const GEL_P: Opsi[] = [
  { v: "normal", label: "Normal", nada: "normal" },
  { v: "p_mitral", label: "P mitral (pembesaran atrium kiri)", nada: "abnormal" },
  { v: "p_pulmonal", label: "P pulmonal (pembesaran atrium kanan)", nada: "abnormal" },
  { v: "retrograd", label: "Inversi / retrograd", nada: "abnormal" },
  { v: "gel_f", label: "Gelombang f (fibrilasi)", nada: "abnormal" },
  { v: "gel_F", label: "Gelombang F (gigi gergaji)", nada: "abnormal" },
  { v: "tidak_tampak", label: "Tidak tampak", nada: "abnormal" },
];

const GEL_T: Opsi[] = [
  { v: "normal", label: "Normal", nada: "normal" },
  { v: "inversi", label: "Inversi", nada: "abnormal" },
  { v: "datar", label: "Mendatar", nada: "waspada" },
  { v: "hiperakut", label: "Hiperakut", nada: "kritis" },
  { v: "runcing", label: "Tinggi runcing (peaked)", nada: "abnormal" },
  { v: "bifasik", label: "Bifasik", nada: "waspada" },
];

const KONDUKSI: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada gangguan", nada: "normal" },
  { v: "avb1", label: "AV blok derajat 1", nada: "waspada" },
  { v: "avb2_m1", label: "AV blok derajat 2 Mobitz I", nada: "abnormal" },
  { v: "avb2_m2", label: "AV blok derajat 2 Mobitz II", nada: "kritis" },
  { v: "avb3", label: "AV blok total", nada: "kritis" },
  { v: "rbbb_ink", label: "RBBB inkomplet", nada: "waspada" },
  { v: "rbbb", label: "RBBB komplet", nada: "abnormal" },
  { v: "lbbb", label: "LBBB", nada: "abnormal" },
  { v: "lafb", label: "Blok fasikular anterior kiri", nada: "waspada" },
  { v: "lpfb", label: "Blok fasikular posterior kiri", nada: "waspada" },
  { v: "wpw", label: "Preeksitasi (WPW)", nada: "abnormal" },
  { v: "ivcd", label: "Gangguan konduksi intraventrikel nonspesifik", nada: "waspada" },
];

const HIPERTROFI: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada", nada: "normal" },
  { v: "lvh", label: "LVH", nada: "abnormal" },
  { v: "rvh", label: "RVH", nada: "abnormal" },
  { v: "lae", label: "Pembesaran atrium kiri", nada: "waspada" },
  { v: "rae", label: "Pembesaran atrium kanan", nada: "waspada" },
];

const ST: Opsi[] = [
  { v: "isoelektrik", label: "Isoelektrik", nada: "normal" },
  { v: "elevasi", label: "Elevasi", nada: "abnormal" },
  { v: "depresi", label: "Depresi", nada: "abnormal" },
  { v: "elevasi_depresi", label: "Elevasi + depresi resiprokal", nada: "abnormal" },
];

const EKTOPIK: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada", nada: "normal" },
  { v: "pac", label: "Ekstrasistol atrium (PAC)", nada: "waspada" },
  { v: "pvc", label: "Ekstrasistol ventrikel (PVC) unifokal", nada: "waspada" },
  { v: "pvc_multi", label: "PVC multifokal", nada: "abnormal" },
  { v: "bigemini", label: "Bigemini", nada: "abnormal" },
  { v: "couplet", label: "Couplet / salvo", nada: "abnormal" },
  { v: "nsvt", label: "VT nonsustained", nada: "kritis" },
];

const adaST = (d: Isian) => ["elevasi", "depresi", "elevasi_depresi"].includes(teks(d, "st"));
const elevasi = (d: Isian) => ["elevasi", "elevasi_depresi"].includes(teks(d, "st"));

/** QTc Bazett & Fridericia dari QT (ms) dan laju (x/menit). */
export function qtc(qt: number, hr: number): { bazett: number; fridericia: number } | null {
  if (!(qt > 0) || !(hr > 0)) return null;
  const rr = 60 / hr;
  return { bazett: Math.round(qt / Math.sqrt(rr)), fridericia: Math.round(qt / Math.cbrt(rr)) };
}

export function kategoriAksis(derajat: number): { label: string; nada: "normal" | "abnormal" } {
  if (derajat >= -30 && derajat <= 90) return { label: "Normal", nada: "normal" };
  if (derajat < -30 && derajat >= -90) return { label: "Deviasi kiri", nada: "abnormal" };
  if (derajat > 90 && derajat <= 180) return { label: "Deviasi kanan", nada: "abnormal" };
  return { label: "Deviasi ekstrem", nada: "abnormal" };
}

/** Ambang elevasi ST (mm) UDMI-4 untuk pasangan sadapan bersebelahan. */
export function ambangElevasi(pasangan: [string, string], k: KonteksPasien): number {
  const [a, b] = pasangan;
  const v2v3 = (s: string) => s === "V2" || s === "V3";
  if (v2v3(a) && v2v3(b)) {
    if (k.jk === "P") return 1.5;
    if (k.jk === "L") return (k.umur ?? 40) >= 40 ? 2 : 2.5;
    return 1.5;
  }
  const kanan = (s: string) => s === "V3R" || s === "V4R";
  const posterior = (s: string) => s === "V7" || s === "V8" || s === "V9";
  if (posterior(a) && posterior(b)) return 0.5;
  if (kanan(a) && kanan(b)) return k.jk === "L" && (k.umur ?? 30) < 30 ? 1 : 0.5;
  return 1;
}

export function batasQtc(k: KonteksPasien): number {
  return k.jk === "L" ? 450 : 460;
}

function hitung(d: Isian, k: KonteksPasien): Turunan[] {
  const out: Turunan[] = [];
  const irama = teks(d, "irama");
  const kritis = IRAMA.find((o) => o.v === irama)?.nada === "kritis";
  if (kritis) out.push({ label: "Irama", nilai: labelOpsi(IRAMA, irama), nada: "kritis", ket: "Aktifkan alur henti jantung / aritmia — lapor DPJP segera." });

  const hr = angka(d, "hr");
  const qt = angka(d, "qt");
  const q = qt !== undefined && hr !== undefined ? qtc(qt, hr) : null;
  if (q) {
    const batas = batasQtc(k);
    const pakai = hr! > 90 ? q.fridericia : q.bazett;
    const nada = pakai >= 500 ? "kritis" : pakai > batas ? "abnormal" : pakai <= 340 ? "waspada" : "normal";
    out.push({
      label: "QTc",
      nilai: `${fmt(q.bazett)} ms (Bazett) · ${fmt(q.fridericia)} ms (Fridericia)`,
      nada,
      ket: pakai >= 500
        ? "QTc ≥ 500 ms — risiko torsades de pointes; tinjau obat pemanjang QT & elektrolit."
        : `Batas memanjang > ${batas} ms${k.jk ? "" : " (jenis kelamin tak diketahui)"}${hr! > 90 ? "; laju > 90 — Fridericia lebih akurat" : ""}.`,
    });
  }

  const aksis = angka(d, "aksis");
  if (aksis !== undefined) {
    const a = kategoriAksis(aksis);
    out.push({ label: "Aksis QRS", nilai: `${fmt(aksis)}° · ${a.label}`, nada: a.nada });
  }

  const sokolow = angka(d, "sokolow");
  if (sokolow !== undefined && sokolow >= 35) {
    out.push({ label: "Sokolow-Lyon", nilai: `${fmt(sokolow, 1)} mm`, nada: "abnormal", ket: "≥ 35 mm — memenuhi kriteria voltase LVH." });
  }

  if (adaST(d)) {
    const sadapan = daftar(d, "st_sadapan");
    const region = regionSadapan(sadapan);
    const mm = angka(d, "st_mm");
    if (elevasi(d)) {
      const pasangan = pasanganBersebelahan(sadapan);
      const ambang = pasangan.length ? Math.min(...pasangan.map((p) => ambangElevasi(p, k))) : undefined;
      if (ambang !== undefined && mm !== undefined && mm >= ambang) {
        out.push({
          label: "Elevasi ST",
          nilai: `${fmt(mm, 1)} mm · ${region.join(", ") || sadapan.join(", ")}`,
          nada: "kritis",
          ket: "Memenuhi kriteria elevasi ST UDMI-4 di ≥ 2 sadapan bersebelahan — pertimbangkan STEMI, lapor DPJP / aktifkan alur reperfusi.",
        });
      } else {
        out.push({
          label: "Elevasi ST",
          nilai: [mm !== undefined && `${fmt(mm, 1)} mm`, region.join(", ")].filter(Boolean).join(" · ") || "—",
          nada: "abnormal",
          ket: pasangan.length === 0 ? "Belum ada 2 sadapan bersebelahan yang dipilih." : `Di bawah ambang UDMI-4 (${fmt(ambang ?? 1, 1)} mm).`,
        });
      }
    } else {
      out.push({ label: "Depresi ST", nilai: [mm !== undefined && `${fmt(mm, 1)} mm`, region.join(", ")].filter(Boolean).join(" · ") || "—", nada: "abnormal" });
    }
  }

  if (daftar(d, "gel_t").includes("hiperakut")) {
    out.push({ label: "Gelombang T", nilai: "Hiperakut", nada: "kritis", ket: "Dapat mendahului elevasi ST — ulangi EKG serial 15–30 menit." });
  }
  const konduksi = daftar(d, "konduksi").filter((v) => v === "avb3" || v === "avb2_m2");
  if (konduksi.length) out.push({ label: "Konduksi", nilai: konduksi.map((v) => labelOpsi(KONDUKSI, v)).join(", "), nada: "kritis", ket: "Risiko bradikardia berat — siapkan pacu transkutan." });
  return out;
}

function ringkas(d: Isian): string {
  const st = teks(d, "st");
  const sadapanSt = daftar(d, "st_sadapan");
  const region = regionSadapan(sadapanSt);
  const qPat = teks(d, "q_patologis") === "ada";
  return paragraf(
    kalimat(
      sebutPilih(d, "irama", IRAMA, "irama "),
      teks(d, "regularitas") && labelOpsi(REGULARITAS, teks(d, "regularitas")).toLowerCase(),
      sebut(d, "hr", "laju", "x/menit"),
      angka(d, "aksis") !== undefined && `aksis ${fmt(angka(d, "aksis")!)}° (${kategoriAksis(angka(d, "aksis")!).label.toLowerCase()})`,
    ),
    kalimat(
      sebutPilih(d, "gel_p", GEL_P, "gelombang P "),
      sebut(d, "pr", "interval PR", "ms"),
      sebut(d, "qrs", "durasi QRS", "ms"),
      sebut(d, "qt", "QT", "ms"),
    ),
    kalimat(
      st && st !== "isoelektrik"
        ? `${labelOpsi(ST, st).toLowerCase()} segmen ST${angka(d, "st_mm") !== undefined ? ` ${fmt(angka(d, "st_mm")!, 1)} mm` : ""}${sadapanSt.length ? ` di ${sadapanSt.join(", ")}${region.length ? ` (${region.join(", ")})` : ""}` : ""}`
        : st && "segmen ST isoelektrik",
      sebutMulti(d, "gel_t", GEL_T, "gelombang T "),
      qPat ? `gelombang Q patologis${daftar(d, "q_sadapan").length ? ` di ${daftar(d, "q_sadapan").join(", ")}` : ""}` : teks(d, "q_patologis") && "tanpa Q patologis",
      teks(d, "gel_u") === "ada" && "gelombang U prominen",
    ),
    kalimat(
      sebutMulti(d, "konduksi", KONDUKSI, "konduksi: "),
      sebutMulti(d, "hipertrofi", HIPERTROFI, "hipertrofi/pembesaran: "),
      sebutMulti(d, "ektopik", EKTOPIK, "ektopik: "),
    ),
    kalimat(sebutPilih(d, "banding", BANDING, "dibanding EKG sebelumnya: ")),
    teks(d, "catatan"),
  );
}

const REGULARITAS: Opsi[] = [
  { v: "reguler", label: "Reguler", nada: "normal" },
  { v: "ireguler", label: "Ireguler", nada: "waspada" },
  { v: "ireguler_total", label: "Ireguler total", nada: "abnormal" },
];

const BANDING: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada pembanding" },
  { v: "tetap", label: "Tidak berubah", nada: "normal" },
  { v: "berubah", label: "Ada perubahan baru", nada: "abnormal" },
];

export const FORM_EKG: FormPenunjang = {
  jenis: "EKG",
  judul: "Elektrokardiografi (EKG)",
  singkat: "EKG",
  deskripsi: "Laporan terstruktur 12 sadapan: irama, interval, aksis, iskemia, konduksi.",
  acuan: [
    "AHA/ACCF/HRS — Standardization & Interpretation of the ECG (2007–2009)",
    "Fourth Universal Definition of Myocardial Infarction (ESC/ACC/AHA/WHF 2018)",
  ],
  seksi: [
    {
      id: "teknis",
      judul: "Teknis rekaman",
      isian: [
        { key: "sadapan", label: "Sadapan", tipe: "pilih", lebar: 3, opsi: [
          { v: "12", label: "12 sadapan" }, { v: "15", label: "15 (+V4R, V8, V9)" },
          { v: "18", label: "18 (+kanan & posterior)" }, { v: "strip", label: "Strip ritme" },
        ] },
        { key: "kualitas", label: "Kualitas", tipe: "pilih", lebar: 3, opsi: [
          { v: "baik", label: "Baik", nada: "normal" }, { v: "artefak_ringan", label: "Artefak minimal", nada: "normal" },
          { v: "artefak", label: "Artefak bermakna", nada: "waspada" },
        ] },
        { key: "kecepatan", label: "Kecepatan kertas", tipe: "pilih", lebar: 3, opsi: [{ v: "25", label: "25 mm/dtk" }, { v: "50", label: "50 mm/dtk" }] },
        { key: "kalibrasi", label: "Kalibrasi", tipe: "pilih", lebar: 3, opsi: [{ v: "10", label: "10 mm/mV" }, { v: "5", label: "5 mm/mV" }, { v: "20", label: "20 mm/mV" }] },
      ],
    },
    {
      id: "irama",
      judul: "Irama & laju",
      isian: [
        { key: "irama", label: "Irama", tipe: "pilih", lebar: 6, opsi: IRAMA },
        { key: "regularitas", label: "Regularitas", tipe: "pilih", lebar: 3, opsi: REGULARITAS },
        { key: "hr", label: "Laju ventrikel", tipe: "angka", satuan: "x/mnt", min: 0, max: 350, lebar: 3, normal: { min: 60, max: 100 } },
      ],
    },
    {
      id: "interval",
      judul: "Gelombang P, interval & aksis",
      isian: [
        { key: "gel_p", label: "Gelombang P", tipe: "pilih", lebar: 6, opsi: GEL_P },
        { key: "pr", label: "Interval PR", tipe: "angka", satuan: "ms", min: 40, max: 600, normal: { min: 120, max: 200 } },
        { key: "qrs", label: "Durasi QRS", tipe: "angka", satuan: "ms", min: 40, max: 300, normal: { max: 110 }, bantuan: "110–119 ms = gangguan konduksi inkomplet; ≥ 120 ms = blok berkas komplet." },
        { key: "qt", label: "Interval QT", tipe: "angka", satuan: "ms", min: 150, max: 800, bantuan: "QTc dihitung otomatis dari QT & laju." },
        { key: "aksis", label: "Aksis QRS", tipe: "angka", satuan: "°", min: -180, max: 180, normal: { min: -30, max: 90 } },
      ],
    },
    {
      id: "iskemia",
      judul: "Segmen ST, gelombang T & Q",
      ket: "Ukur elevasi/depresi ST pada titik J.",
      isian: [
        { key: "st", label: "Segmen ST", tipe: "pilih", lebar: 6, opsi: ST },
        { key: "st_sadapan", label: "Sadapan dengan perubahan ST", tipe: "multi", lebar: 6, opsi: SADAPAN, tampil: adaST },
        { key: "st_mm", label: "Deviasi ST maksimal", tipe: "angka", satuan: "mm", min: 0, max: 20, desimal: 1, tampil: adaST,
          bantuan: "Elevasi bermakna ≥ 1 mm; V2–V3: ≥ 2 mm (L ≥ 40 th), ≥ 2,5 mm (L < 40 th), ≥ 1,5 mm (P)." },
        { key: "gel_t", label: "Gelombang T", tipe: "multi", eksklusif: "normal", lebar: 6, opsi: GEL_T },
        { key: "q_patologis", label: "Gelombang Q patologis", tipe: "pilih", lebar: 3, opsi: [
          { v: "tidak_ada", label: "Tidak ada", nada: "normal" }, { v: "ada", label: "Ada", nada: "abnormal" },
        ] },
        { key: "gel_u", label: "Gelombang U", tipe: "pilih", lebar: 3, opsi: [
          { v: "tidak_ada", label: "Tidak prominen", nada: "normal" }, { v: "ada", label: "Prominen", nada: "waspada" },
        ] },
        { key: "q_sadapan", label: "Sadapan dengan Q patologis", tipe: "multi", lebar: 6, opsi: SADAPAN, tampil: (d) => teks(d, "q_patologis") === "ada" },
      ],
    },
    {
      id: "konduksi",
      judul: "Konduksi, hipertrofi & ektopik",
      isian: [
        { key: "konduksi", label: "Gangguan konduksi", tipe: "multi", eksklusif: "tidak_ada", lebar: 6, opsi: KONDUKSI },
        { key: "hipertrofi", label: "Hipertrofi / pembesaran ruang", tipe: "multi", eksklusif: "tidak_ada", lebar: 6, opsi: HIPERTROFI },
        { key: "sokolow", label: "SV1 + RV5/V6 (Sokolow-Lyon)", tipe: "angka", satuan: "mm", min: 0, max: 100, desimal: 1, lebar: 3, normal: { max: 34.9 } },
        { key: "ektopik", label: "Denyut ektopik", tipe: "multi", eksklusif: "tidak_ada", lebar: 6, opsi: EKTOPIK },
        { key: "banding", label: "Perbandingan dengan EKG sebelumnya", tipe: "pilih", lebar: 6, opsi: BANDING },
        { key: "catatan", label: "Catatan tambahan", tipe: "teks", lebar: 6, baris: 2, maks: 1000, placeholder: "Temuan lain, mis. pola Brugada, Wellens, de Winter…" },
      ],
    },
  ],
  hitung,
  ringkas: (d) => ringkas(d),
};
