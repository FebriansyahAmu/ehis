// Katalog Pemeriksaan Fisik (status generalis + per sistem) — dipakai UI & Service server. Murni, tanpa I/O.
//
// Prinsip dokumentasi (menggantikan pola lama "isi teks normal untuk semua sistem"):
//  • Tiap sistem punya 3 keadaan: TIDAK DIPERIKSA (default, tidak disimpan) · NORMAL · ABNORMAL.
//    Sistem yang tidak diperiksa tidak boleh tampil "normal" di rekam medis (risiko copy-paste/cloning).
//  • Abnormal wajib berisi temuan (teks atau pilihan temuan cepat).
//  • Kesadaran kualitatif hanya Compos mentis/Somnolen/Sopor/Koma; derajat pasti = GCS di tab TTV.
//    "Apatis" (istilah tak baku) & "Delirium" (sindrom, bukan derajat kesadaran) tidak ditawarkan lagi —
//    konfusi akut dicatat sebagai temuan Status mental. Nilai lama tetap terbaca.
//  • TTV/BB/TB = satu sumber di tab TTV (Observation); di sini hanya ditampilkan.
// Urutan sistem mengikuti urutan head-to-toe buku ajar pemeriksaan fisik (kulit → kepala → … → neurologis).

export const KU_OPSI = ["Baik", "Sedang", "Berat"] as const;
export type Ku = (typeof KU_OPSI)[number];
export const KU_LABEL: Record<Ku, string> = { Baik: "Baik / sakit ringan", Sedang: "Tampak sakit sedang", Berat: "Tampak sakit berat" };

export const KESADARAN_OPSI = ["Composmentis", "Somnolen", "Sopor", "Koma"] as const;
export type Kesadaran = (typeof KESADARAN_OPSI)[number];
export const KESADARAN_LABEL: Record<string, string> = {
  Composmentis: "Compos mentis", Somnolen: "Somnolen", Sopor: "Sopor", Koma: "Koma",
  // nilai lama (hanya terbaca)
  Apatis: "Apatis", Delirium: "Delirium",
};

export const GIZI_OPSI = ["Baik", "Kurang", "Lebih", "Obesitas"] as const;
export type Gizi = (typeof GIZI_OPSI)[number];

export type StatusSistem = "normal" | "abnormal";
export interface HasilSistem { status: StatusSistem; teks: string; temuan: string[] }

export interface TemuanCepat { id: string; label: string }
export interface DefSistem {
  key: string;
  label: string;
  /** Kalimat normal baku — diisikan saat tombol Normal ditekan, tetap bisa disunting. */
  normal: string;
  temuan: TemuanCepat[];
  opsional?: boolean;
  /** Teks normal versi form lama (klasifikasi data lama). */
  normalLama?: string;
}

const t = (id: string, label: string): TemuanCepat => ({ id, label });

export const SISTEM_FISIK: DefSistem[] = [
  {
    key: "kulit", label: "Kulit & kuku",
    normal: "Turgor baik, tidak pucat, tidak ikterik, tidak sianosis, tidak ada ruam, lesi maupun luka tekan.",
    temuan: [t("pucat", "Pucat"), t("ikterik", "Ikterik"), t("sianosis", "Sianosis"), t("ruam", "Ruam"), t("petekie", "Petekie / purpura"), t("turgor_turun", "Turgor menurun"), t("luka_tekan", "Luka tekan")],
    normalLama: "Turgor kulit baik, tidak ikterik, tidak sianosis, tidak ada lesi, tidak ada luka tekan.",
  },
  {
    key: "kepala", label: "Kepala",
    normal: "Normosefal, tidak ada jejas maupun nyeri tekan.",
    temuan: [t("jejas", "Jejas / hematoma"), t("nyeri_tekan", "Nyeri tekan")],
    normalLama: "Normocephali, rambut distribusi merata, tidak ada nyeri tekan.",
  },
  {
    key: "mata", label: "Mata",
    normal: "Konjungtiva tidak anemis, sklera tidak ikterik, pupil isokor ⌀3 mm, refleks cahaya +/+.",
    temuan: [t("konjungtiva_anemis", "Konjungtiva anemis"), t("sklera_ikterik", "Sklera ikterik"), t("pupil_anisokor", "Pupil anisokor"), t("refleks_cahaya_neg", "Refleks cahaya negatif")],
    normalLama: "Konjungtiva tidak anemis, sklera tidak ikterik, pupil isokor bulat ∅3mm, refleks cahaya +/+, gerakan bola mata baik ke semua arah.",
  },
  {
    key: "tht", label: "Telinga, hidung, tenggorok",
    normal: "Telinga dan hidung tanpa sekret, faring tidak hiperemis, tonsil T1/T1.",
    temuan: [t("faring_hiperemis", "Faring hiperemis"), t("tonsil_besar", "Tonsil membesar"), t("sekret_hidung", "Sekret hidung"), t("otore", "Otore")],
    normalLama: "Hidung: simetris, sekret (-). Telinga: aurikula normal, membran timpani intak. Mulut: mukosa lembab, faring tidak hiperemis, tonsil T1/T1.",
  },
  {
    key: "mulut", label: "Mulut & gigi",
    normal: "Mukosa bibir lembap, lidah bersih, gigi geligi baik.",
    temuan: [t("mukosa_kering", "Mukosa kering"), t("stomatitis", "Stomatitis / sariawan"), t("karies", "Karies / gigi berlubang")],
  },
  {
    key: "leher", label: "Leher",
    normal: "JVP tidak meningkat, trakea di tengah, tidak ada pembesaran kelenjar getah bening maupun tiroid.",
    temuan: [t("jvp_meningkat", "JVP meningkat"), t("kgb_besar", "Pembesaran KGB"), t("tiroid_besar", "Pembesaran tiroid"), t("deviasi_trakea", "Deviasi trakea")],
    normalLama: "Tidak ada pembesaran KGB, tidak ada deviasi trakea, tidak ada peningkatan JVP, tidak ada pembesaran tiroid.",
  },
  {
    key: "toraks_paru", label: "Toraks & paru",
    normal: "Gerak napas simetris, tidak ada retraksi, perkusi sonor, suara napas vesikuler +/+, ronki −/−, mengi −/−.",
    temuan: [t("retraksi", "Retraksi"), t("ronki", "Ronki"), t("mengi", "Mengi / wheezing"), t("sn_menurun", "Suara napas menurun"), t("redup", "Perkusi redup")],
    normalLama: "Simetris statis dan dinamis. Fremitus vokal sama kanan dan kiri. Sonor pada perkusi. Suara napas vesikuler +/+, ronkhi -/-, wheezing -/-.",
  },
  {
    key: "jantung", label: "Jantung & pembuluh darah",
    normal: "Iktus kordis tidak tampak, bunyi jantung I–II reguler, murmur (−), gallop (−).",
    temuan: [t("murmur", "Murmur"), t("gallop", "Gallop"), t("ireguler", "Irama ireguler"), t("kardiomegali", "Batas jantung melebar")],
    normalLama: "Iktus kordis tidak tampak, tidak teraba. Batas jantung dalam batas normal. Bunyi jantung S1 S2 normal, reguler, tidak ada murmur, tidak ada gallop.",
  },
  {
    key: "payudara", label: "Payudara", opsional: true,
    normal: "Simetris, tidak ada massa, retraksi puting maupun sekret.",
    temuan: [t("massa", "Massa"), t("retraksi_puting", "Retraksi puting"), t("sekret", "Sekret puting")],
  },
  {
    key: "abdomen", label: "Abdomen",
    normal: "Datar, supel, bising usus normal, tidak ada nyeri tekan, hepar dan lien tidak teraba, timpani.",
    temuan: [t("distensi", "Distensi"), t("nyeri_tekan", "Nyeri tekan"), t("defans", "Defans muskular"), t("bu_menurun", "Bising usus menurun"), t("bu_meningkat", "Bising usus meningkat"), t("hepatomegali", "Hepatomegali"), t("splenomegali", "Splenomegali"), t("asites", "Asites")],
    normalLama: "Datar, supel. Bising usus (+) normal. Tidak ada nyeri tekan, tidak ada defense musculaire. Hepar dan lien tidak teraba. Perkusi timpani.",
  },
  {
    key: "urogenital", label: "Genitalia & urogenital",
    normal: "Nyeri ketok kostovertebra (−), kandung kemih tidak teraba.",
    temuan: [t("nyeri_ketok_cva", "Nyeri ketok CVA"), t("vu_penuh", "Kandung kemih penuh"), t("kateter", "Terpasang kateter urin")],
    normalLama: "Tidak ada nyeri ketuk kostovertebra. Kandung kemih tidak teraba. BAK tidak ada keluhan.",
  },
  {
    key: "anorektal", label: "Anus & rektum", opsional: true,
    normal: "Tidak ada hemoroid, fisura maupun massa.",
    temuan: [t("hemoroid", "Hemoroid"), t("massa", "Massa"), t("darah", "Darah / melena")],
  },
  {
    key: "ekstremitas", label: "Muskuloskeletal & ekstremitas",
    normal: "Akral hangat, CRT < 2 detik, tidak ada edema maupun deformitas, gerak sendi bebas.",
    temuan: [t("akral_dingin", "Akral dingin"), t("crt_memanjang", "CRT ≥ 2 detik"), t("edema", "Edema"), t("deformitas", "Deformitas"), t("nadi_lemah", "Nadi perifer lemah")],
    normalLama: "Akral hangat, CRT <2 detik. Tidak ada edema. ROM baik. Kekuatan motorik 5/5/5/5.",
  },
  {
    key: "neurologi", label: "Neurologis",
    normal: "Kaku kuduk (−), nervus kranialis dalam batas normal, motorik 5/5 keempat ekstremitas, refleks fisiologis +/+, refleks patologis (−), sensorik baik.",
    temuan: [t("kaku_kuduk", "Kaku kuduk"), t("lateralisasi", "Lateralisasi"), t("paresis", "Kelemahan motorik"), t("refleks_patologis", "Refleks patologis"), t("sensorik", "Gangguan sensorik"), t("n_kranialis", "Paresis nervus kranialis")],
    normalLama: "Kaku kuduk (-). Refleks fisiologis +/+ normal. Refleks patologis (-). Kekuatan motorik 5555/5555. Sensorik baik.",
  },
  {
    key: "status_mental", label: "Status mental",
    normal: "Perhatian baik, afek sesuai, bicara lancar dan koheren.",
    temuan: [t("konfusi_akut", "Konfusi akut (delirium)"), t("agitasi", "Gelisah / agitasi"), t("afek", "Afek tidak sesuai"), t("disartria", "Bicara pelo")],
  },
];

export const SISTEM_BY_KEY: ReadonlyMap<string, DefSistem> = new Map(SISTEM_FISIK.map((d) => [d.key, d]));

/** Label temuan checklist form lama (kolom temuan_abnormal sebelum 2026-12). */
export const TEMUAN_LAMA: Record<string, string> = {
  edema: "Edema", sianosis: "Sianosis", ikterus: "Ikterus", pucat: "Pucat / anemis", ronkhi: "Ronki",
  wheezing: "Mengi", nyeri_tekan: "Nyeri tekan abdomen", hepatomegali: "Hepatomegali", splenomegali: "Splenomegali",
  asites: "Asites", jvp_meningkat: "JVP meningkat", akral_dingin: "Akral dingin", dekubitus: "Luka dekubitus",
  penurunan_ku: "Penurunan KU",
};

export function labelTemuan(sistemKey: string, id: string): string {
  return SISTEM_BY_KEY.get(sistemKey)?.temuan.find((x) => x.id === id)?.label ?? id;
}

/** Normalisasi kolom JSONB `sistem` (bentuk baru {status,teks,temuan} ATAU string bentuk lama). */
export function bacaSistem(raw: unknown): Record<string, HasilSistem> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, HasilSistem> = {};
  for (const [key, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") {
      const teks = v.trim();
      if (!teks) continue;
      const def = SISTEM_BY_KEY.get(key);
      const normal = teks === def?.normal || teks === def?.normalLama;
      out[key] = { status: normal ? "normal" : "abnormal", teks, temuan: [] };
      continue;
    }
    if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      const status = o.status === "abnormal" ? "abnormal" : o.status === "normal" ? "normal" : null;
      if (!status) continue;
      out[key] = {
        status,
        teks: typeof o.teks === "string" ? o.teks : "",
        temuan: Array.isArray(o.temuan) ? o.temuan.filter((x): x is string => typeof x === "string") : [],
      };
    }
  }
  return out;
}

export interface GalatFisik { kunci: string; pesan: string }

/** Aturan simpan — sama di UI (validasi saat simpan) & server (validasi ulang). */
export function periksaIsian(sistem: Record<string, HasilSistem>): GalatFisik[] {
  const galat: GalatFisik[] = [];
  const keys = Object.keys(sistem);
  if (keys.length === 0) galat.push({ kunci: "sistem", pesan: "Tandai minimal satu sistem yang diperiksa" });
  for (const key of keys) {
    const def = SISTEM_BY_KEY.get(key);
    const h = sistem[key];
    if (!def) { galat.push({ kunci: `sistem.${key}`, pesan: `Sistem "${key}" tidak dikenal` }); continue; }
    const asing = h.temuan.filter((id) => !def.temuan.some((x) => x.id === id));
    if (asing.length) galat.push({ kunci: `sistem.${key}`, pesan: `Temuan ${def.label} tidak dikenal: ${asing.join(", ")}` });
    if (h.status === "abnormal" && !h.teks.trim() && h.temuan.length === 0) {
      galat.push({ kunci: `sistem.${key}`, pesan: `Tuliskan temuan abnormal ${def.label.toLowerCase()}` });
    }
    if (h.status === "normal" && h.temuan.length > 0) {
      galat.push({ kunci: `sistem.${key}`, pesan: `${def.label}: temuan abnormal dipilih tapi ditandai normal` });
    }
  }
  return galat;
}

/** Daftar "sistem.temuan" — disimpan ke kolom temuan_abnormal (kueri/laporan). */
export function ratakanTemuan(sistem: Record<string, HasilSistem>): string[] {
  return Object.entries(sistem).flatMap(([k, h]) => (h.status === "abnormal" ? h.temuan.map((id) => `${k}.${id}`) : []));
}

/** Kategori IMT dewasa (ambang Kemenkes P2PTM) — petunjuk saja; status gizi tetap kesan klinis. */
export function kategoriImt(imt: number): { label: string; nada: "normal" | "waspada" | "abnormal" } {
  if (imt < 17) return { label: "Kurus berat", nada: "abnormal" };
  if (imt < 18.5) return { label: "Kurus ringan", nada: "waspada" };
  if (imt <= 25) return { label: "Normal", nada: "normal" };
  if (imt <= 27) return { label: "Gemuk ringan", nada: "waspada" };
  return { label: "Gemuk berat", nada: "abnormal" };
}
