// Referensi kode contoh untuk pencarian koding (C-A19 → C-M28 `search_diagnosis_inagrouper` /
// C-M29 `search_procedures_inagrouper`; INA-CBG → `search_diagnosis` / `search_procedures`).
// Di backend: hasil pencarian E-Klaim dicache 24 jam.
// Cakupan: semua kode yang dipakai data contoh + kode umum RS kelas C/B untuk mencoba pencarian.
// Kolom ke-3 `false` = kode IM tidak dikenal INA-CBG → ditandai sesudah import (E2101).
// Referensi INA-CBG (ICD-10 2010 / ICD-9-CM 2010) = kode IM yang berlaku + padanan 4 karakter di DX_INACBG.
// DATA CONTOH — deskripsi ilustrasi, bukan tabel resmi ICD-10-IM/ICD-9-CM-IM Kemenkes.

import type { ReferensiKodeDTO, ReferensiQuery } from "@/lib/schemas/eklaim/klaim";

type Baris = [kode: string, deskripsi: string, berlakuInacbg?: boolean];

const DX: Baris[] = [
  ["A09", "Diare dan gastroenteritis diduga infeksi"],
  ["A01.0", "Demam tifoid"],
  ["A15.0", "Tuberkulosis paru, terkonfirmasi bakteriologis"],
  ["A91", "Demam berdarah dengue"],
  ["C50.9", "Neoplasma ganas payudara, tidak spesifik"],
  ["C61", "Neoplasma ganas prostat"],
  ["D64.9", "Anemia, tidak spesifik"],
  ["E11.9", "Diabetes melitus tipe 2 tanpa komplikasi"],
  ["E11.51", "Diabetes melitus tipe 2 dengan angiopati perifer tanpa gangren", false],
  ["E11.52", "Diabetes melitus tipe 2 dengan gangren perifer", false],
  ["E11.6", "Diabetes melitus tipe 2 dengan komplikasi lain"],
  ["E11.65", "Diabetes melitus tipe 2 dengan hiperglikemia", false],
  ["E78.5", "Hiperlipidemia, tidak spesifik"],
  ["E86", "Dehidrasi"],
  ["E87.1", "Hiponatremia"],
  ["E87.6", "Hipokalemia"],
  ["G43.9", "Migren, tidak spesifik"],
  ["H25.9", "Katarak senilis, tidak spesifik"],
  ["I10", "Hipertensi esensial"],
  ["I11.0", "Penyakit jantung hipertensi dengan gagal jantung"],
  ["I21.0", "Infark miokard akut transmural dinding anterior"],
  ["I21.1", "Infark miokard akut transmural dinding inferior"],
  ["I21.4", "Infark miokard akut subendokardial (NSTEMI)"],
  ["I25.1", "Penyakit jantung aterosklerotik"],
  ["I48.9", "Fibrilasi atrium, tidak spesifik"],
  ["I50.0", "Gagal jantung kongestif"],
  ["I50.9", "Gagal jantung, tidak spesifik"],
  ["I63.9", "Infark serebral, tidak spesifik"],
  ["I70.24", "Aterosklerosis arteri tungkai dengan ulkus", false],
  ["J18.90", "Pneumonia, tidak spesifik, tanpa komplikasi", false],
  ["J18.91", "Pneumonia, tidak spesifik, dengan efusi pleura", false],
  ["J44.1", "PPOK dengan eksaserbasi akut"],
  ["J45.9", "Asma, tidak spesifik"],
  ["J96.0", "Gagal napas akut"],
  ["K29.7", "Gastritis, tidak spesifik"],
  ["K35.80", "Apendisitis akut tanpa peritonitis umum", false],
  ["K80.20", "Batu kandung empedu tanpa kolesistitis", false],
  ["K92.2", "Perdarahan saluran cerna, tidak spesifik"],
  ["N18.5", "Penyakit ginjal kronik stadium 5"],
  ["N20.0", "Batu ginjal"],
  ["N39.0", "Infeksi saluran kemih, lokasi tidak spesifik"],
  ["N40", "Hiperplasia prostat"],
  ["O34.2", "Perawatan ibu karena parut uterus bekas operasi"],
  ["O80.0", "Persalinan spontan presentasi belakang kepala"],
  ["O82.0", "Persalinan dengan seksio sesarea elektif"],
  ["P07.3", "Bayi prematur lainnya"],
  ["P22.0", "Sindrom gawat napas neonatus"],
  ["R04.2", "Hemoptisis"],
  ["R06.0", "Dispnea"],
  ["R07.4", "Nyeri dada, tidak spesifik"],
  ["R31", "Hematuria, tidak spesifik"],
  ["R50.9", "Demam, tidak spesifik"],
  ["R51", "Nyeri kepala"],
  ["S72.00", "Fraktur kolum femur, tertutup", false],
  ["S72.01", "Fraktur kolum femur, terbuka", false],
  ["W19.9", "Jatuh, tidak spesifik, tempat tidak spesifik", false],
  ["Z37.0", "Lahir hidup tunggal"],
  ["Z50.1", "Terapi fisik lainnya (rehabilitasi)"],
  ["Z51.1", "Sesi kemoterapi untuk neoplasma"],
];

const PX: Baris[] = [
  ["00.40", "Prosedur pada satu pembuluh darah"],
  ["00.41", "Prosedur pada dua pembuluh darah"],
  ["00.45", "Pemasangan satu stent vaskular"],
  ["00.46", "Pemasangan dua stent vaskular"],
  ["00.47", "Pemasangan tiga stent vaskular"],
  ["00.66", "Angioplasti koroner transluminal perkutan (PTCA)"],
  ["13.19", "Ekstraksi lensa intrakapsular lainnya"],
  ["13.41", "Fakoemulsifikasi dan aspirasi katarak"],
  ["13.70", "Pemasangan lensa intraokular, tidak spesifik"],
  ["13.71", "Pemasangan lensa intraokular bersamaan ekstraksi katarak"],
  ["13.72", "Pemasangan lensa intraokular sekunder"],
  ["33.22", "Bronkoskopi fiberoptik"],
  ["33.24", "Bronkoskopi tertutup dengan biopsi"],
  ["36.06", "Pemasangan stent arteri koroner non drug-eluting"],
  ["36.07", "Pemasangan stent arteri koroner drug-eluting"],
  ["37.21", "Kateterisasi jantung kanan"],
  ["37.22", "Kateterisasi jantung kiri"],
  ["37.23", "Kateterisasi jantung kanan dan kiri"],
  ["38.93", "Kateterisasi vena lainnya (CVC)"],
  ["39.95", "Hemodialisis"],
  ["45.13", "Esofagogastroduodenoskopi (EGD)"],
  ["47.09", "Apendektomi lainnya"],
  ["51.23", "Kolesistektomi laparoskopik"],
  ["57.94", "Pemasangan kateter urin menetap"],
  ["73.59", "Persalinan dibantu manual lainnya"],
  ["74.1", "Seksio sesarea segmen bawah"],
  ["75.69", "Penjahitan robekan perineum lainnya"],
  ["79.35", "Reduksi terbuka fraktur femur dengan fiksasi interna"],
  ["81.54", "Penggantian total sendi lutut"],
  ["86.04", "Insisi dengan drainase kulit dan jaringan subkutan"],
  ["86.22", "Debridemen eksisional luka"],
  ["86.59", "Penjahitan kulit dan jaringan subkutan"],
  ["87.03", "CT scan kepala"],
  ["87.44", "Rontgen toraks rutin"],
  ["88.53", "Angiokardiografi ventrikel kiri"],
  ["88.56", "Arteriografi koroner dua kateter"],
  ["88.57", "Arteriografi koroner lainnya"],
  ["88.72", "Ekokardiografi"],
  ["89.01", "Wawancara dan evaluasi singkat"],
  ["89.52", "Elektrokardiogram"],
  ["93.39", "Fisioterapi lainnya"],
  ["93.90", "Ventilasi tekanan positif kontinu (CPAP)"],
  ["93.94", "Terapi nebulizer"],
  ["93.96", "Terapi oksigen"],
  ["96.71", "Ventilasi mekanik kontinu < 96 jam"],
  ["96.72", "Ventilasi mekanik kontinu ≥ 96 jam"],
  ["98.51", "ESWL ginjal, ureter, dan/atau kandung kemih"],
  ["99.04", "Transfusi sel darah merah pekat"],
  ["99.15", "Nutrisi parenteral"],
  ["99.25", "Injeksi zat kemoterapi kanker"],
];

/** Padanan INA-CBG untuk kode IM yang tidak berlaku (tingkat kategori 4 karakter). */
const DX_INACBG: Baris[] = [
  ["E11.5", "Diabetes melitus tipe 2 dengan komplikasi sirkulasi perifer"],
  ["I70.2", "Aterosklerosis arteri ekstremitas"],
  ["J18.9", "Pneumonia, tidak spesifik"],
  ["K35.8", "Apendisitis akut, lainnya dan tidak spesifik"],
  ["K80.2", "Batu kandung empedu tanpa kolesistitis"],
  ["S72.0", "Fraktur kolum femur"],
];

function keDto(jenis: "dx" | "px", [kode, deskripsi, inacbg]: Baris): ReferensiKodeDTO {
  return { sistem: "idrg", jenis, kode, deskripsi, berlakuInacbg: inacbg ?? true };
}

const INDEKS = new Map<string, ReferensiKodeDTO>([
  ...DX.map((b) => [`dx|${b[0]}`, keDto("dx", b)] as const),
  ...PX.map((b) => [`px|${b[0]}`, keDto("px", b)] as const),
]);

const REF_INACBG: Record<"dx" | "px", ReferensiKodeDTO[]> = {
  dx: [...DX.filter((b) => b[2] !== false), ...DX_INACBG]
    .map((b) => ({ ...keDto("dx", b), sistem: "inacbg" as const, berlakuInacbg: true }))
    .sort((a, b) => a.kode.localeCompare(b.kode)),
  px: PX.filter((b) => b[2] !== false).map((b) => ({ ...keDto("px", b), sistem: "inacbg" as const, berlakuInacbg: true })),
};

const INDEKS_INACBG = new Map<string, ReferensiKodeDTO>([
  ...REF_INACBG.dx.map((r) => [`dx|${r.kode}`, r] as const),
  ...REF_INACBG.px.map((r) => [`px|${r.kode}`, r] as const),
]);

export function cariReferensiContoh(q: ReferensiQuery, batas = 20): ReferensiKodeDTO[] {
  const t = q.q.trim().toLowerCase();
  if (!t) return [];
  const sumber = q.sistem === "inacbg" ? REF_INACBG[q.jenis] : (q.jenis === "dx" ? DX : PX).map((b) => keDto(q.jenis, b));
  const skor = (r: ReferensiKodeDTO) => {
    const kode = r.kode.toLowerCase();
    if (kode === t) return 0;
    if (kode.startsWith(t)) return 1;
    if (r.deskripsi.toLowerCase().split(/\s+/).some((w) => w.startsWith(t))) return 2;
    return 3;
  };
  return sumber
    .filter((r) => r.kode.toLowerCase().includes(t) || r.deskripsi.toLowerCase().includes(t))
    .sort((a, b) => skor(a) - skor(b) || a.kode.localeCompare(b.kode))
    .slice(0, batas);
}

/** Kode iDRG (ICD-10-IM / ICD-9-CM-IM). */
export function referensiKode(jenis: "dx" | "px", kode: string): ReferensiKodeDTO | null {
  return INDEKS.get(`${jenis}|${kode}`) ?? null;
}

/** Kode INA-CBG (ICD-10 2010 / ICD-9-CM 2010); null = tidak dikenal INA-CBG (E2101). */
export function referensiInacbg(jenis: "dx" | "px", kode: string): ReferensiKodeDTO | null {
  return INDEKS_INACBG.get(`${jenis}|${kode}`) ?? null;
}
