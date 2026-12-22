// Katalog media kontras (murni, dipakai layar & server): zat + kelompok reaksi silang, gejala + derajat,
// pencegahan, premedikasi, penanganan. Acuan:
//  - ESUR CMSC 2025 (Eur Radiol 35:6798 & 35:6811): awitan, isi catatan reaksi, kelompok reaksi silang.
//  - ACR Manual on Contrast Media: derajat reaksi; konsensus ACR–AAAAI 2025: ganti zat, premedikasi.
// Kelompok iodium mengikuti rantai samping karbamoil. Ini saran, bukan jaminan bebas reaksi silang.

export const GOLONGAN = ["Iodium", "Gadolinium", "Oral"] as const;
export type Golongan = (typeof GOLONGAN)[number];
export const LABEL_GOLONGAN: Record<Golongan, string> = {
  Iodium: "Kontras iodium", Gadolinium: "Gadolinium", Oral: "Barium atau oral",
};

/** Kelompok reaksi silang: A–D iodium · MA/MB/MC gadolinium makrosiklik · L gadolinium linear. */
export type KelompokZat = "A" | "B" | "C" | "D" | "MA" | "MB" | "MC" | "L" | null;

export interface Zat {
  kode: string;
  nama: string;
  /** Contoh merek, membantu petugas mencocokkan dengan botol. */
  merek: string;
  golongan: Golongan;
  kelompok: KelompokZat;
  /** Gadolinium ACR grup I: hindari pada eGFR < 30, AKI, atau dialisis (risiko NSF). */
  nsf?: true;
}

export const ZAT: readonly Zat[] = [
  { kode: "iohexol", nama: "Iohexol", merek: "Omnipaque", golongan: "Iodium", kelompok: "A" },
  { kode: "iopromide", nama: "Iopromide", merek: "Ultravist", golongan: "Iodium", kelompok: "C" },
  { kode: "iopamidol", nama: "Iopamidol", merek: "Iopamiro", golongan: "Iodium", kelompok: "B" },
  { kode: "iodixanol", nama: "Iodixanol", merek: "Visipaque", golongan: "Iodium", kelompok: "A" },
  { kode: "iomeprol", nama: "Iomeprol", merek: "Iomeron", golongan: "Iodium", kelompok: "A" },
  { kode: "ioversol", nama: "Ioversol", merek: "Optiray", golongan: "Iodium", kelompok: "A" },
  { kode: "iobitridol", nama: "Iobitridol", merek: "Xenetix", golongan: "Iodium", kelompok: "D" },
  { kode: "gadoterat", nama: "Gadoterat meglumin", merek: "Dotarem, Clariscan", golongan: "Gadolinium", kelompok: "MA" },
  { kode: "gadobutrol", nama: "Gadobutrol", merek: "Gadovist", golongan: "Gadolinium", kelompok: "MB" },
  { kode: "gadoteridol", nama: "Gadoteridol", merek: "ProHance", golongan: "Gadolinium", kelompok: "MB" },
  { kode: "gadopiklenol", nama: "Gadopiklenol", merek: "Elucirem, Vueway", golongan: "Gadolinium", kelompok: "MC" },
  { kode: "gadoksetat", nama: "Gadoksetat", merek: "Primovist", golongan: "Gadolinium", kelompok: "L" },
  { kode: "gadodiamid", nama: "Gadodiamid", merek: "Omniscan", golongan: "Gadolinium", kelompok: "L", nsf: true },
  { kode: "gadopentetat", nama: "Gadopentetat dimeglumin", merek: "Magnevist", golongan: "Gadolinium", kelompok: "L", nsf: true },
  { kode: "barium", nama: "Barium sulfat", merek: "suspensi oral atau rektal", golongan: "Oral", kelompok: null },
];
const PETA_ZAT = new Map(ZAT.map((z) => [z.kode, z]));
export const zatDari = (kode: string | null | undefined): Zat | undefined => (kode ? PETA_ZAT.get(kode) : undefined);
export const zatGolongan = (g: Golongan): Zat[] => ZAT.filter((z) => z.golongan === g);

/** Kelompok pengganti bila zat dari kelompok ini pernah memicu reaksi (ESUR 2025). */
const PENGGANTI: Partial<Record<Exclude<KelompokZat, null>, readonly KelompokZat[]>> = {
  A: ["B", "D"], B: ["A", "C", "D"], C: ["B"], D: ["A", "B"], MA: ["MB"], MB: ["MA"],
};

/** Zat pengganti untuk semua pemicu sekaligus. Pemicu iodium tidak diketahui → kelompok B/D (pemicu
 *  tersering kelompok A). Kosong = acuan tidak punya saran, perlu dokter/alergolog. */
export function zatPengganti(golongan: Golongan, pemicu: readonly (string | null)[]): Zat[] {
  const calon = zatGolongan(golongan).filter((z) => !pemicu.includes(z.kode));
  return calon.filter((z) => pemicu.every((p) => {
    const asal = zatDari(p);
    const boleh = asal?.kelompok ? PENGGANTI[asal.kelompok] : golongan === "Iodium" ? (["B", "D"] as const) : undefined;
    return (boleh as readonly KelompokZat[] | undefined)?.includes(z.kelompok) ?? false;
  }));
}

/** Jenis kontras Katalog Radiologi → golongan. */
export function golonganDari(jenis: string): Golongan | null {
  if (jenis === "IV_Iodinasi" || jenis === "Kombinasi") return "Iodium";
  if (jenis === "Gadolinium") return "Gadolinium";
  return jenis === "Oral" || jenis === "Rektal" ? "Oral" : null;
}

export const RUTE = ["IV", "Oral", "Rektal", "Intraarteri", "Intrakaviter"] as const;
export type Rute = (typeof RUTE)[number];

// ── Reaksi ──────────────────────────────────────────────────────────────────

export const DERAJAT = ["Ringan", "Sedang", "Berat", "TidakDiketahui"] as const;
export type Derajat = (typeof DERAJAT)[number];
export const LABEL_DERAJAT: Record<Derajat, string> = { Ringan: "Ringan", Sedang: "Sedang", Berat: "Berat", TidakDiketahui: "Derajat tidak diketahui" };

export const JENIS_REAKSI = ["Hipersensitivitas", "Fisiologis"] as const;
export type JenisReaksi = (typeof JENIS_REAKSI)[number];
export const LABEL_JENIS: Record<JenisReaksi, string> = { Hipersensitivitas: "Reaksi alergi", Fisiologis: "Reaksi fisiologis" };

export const AWITAN = ["segera", "lambat", "tidakTahu"] as const;
export type Awitan = (typeof AWITAN)[number];
export const LABEL_AWITAN: Record<Awitan, string> = { segera: "Dalam 1 jam", lambat: "Lebih dari 1 jam", tidakTahu: "Tidak diketahui" };

export interface Gejala {
  kode: string;
  label: string;
  jenis: JenisReaksi;
  derajat: Exclude<Derajat, "TidakDiketahui">;
  /** Tanda bahaya kulit (SJS/TEN/DRESS): golongan ini tidak boleh diberikan lagi. */
  bahayaKulit?: true;
}
const g = (kode: string, label: string, jenis: JenisReaksi, derajat: Gejala["derajat"], bahayaKulit?: true): Gejala => ({ kode, label, jenis, derajat, ...(bahayaKulit && { bahayaKulit }) });

export const GEJALA: readonly Gejala[] = [
  g("biduran-terbatas", "Biduran atau gatal terbatas", "Hipersensitivitas", "Ringan"),
  g("bersin", "Bersin, hidung tersumbat, mata merah", "Hipersensitivitas", "Ringan"),
  g("tenggorok-gatal", "Tenggorok gatal", "Hipersensitivitas", "Ringan"),
  g("ruam-ringan", "Ruam kulit terbatas", "Hipersensitivitas", "Ringan"),
  g("biduran-luas", "Biduran atau gatal luas", "Hipersensitivitas", "Sedang"),
  g("eritema-luas", "Kulit merah luas, tekanan darah stabil", "Hipersensitivitas", "Sedang"),
  g("bengkak-wajah", "Bengkak wajah tanpa sesak", "Hipersensitivitas", "Sedang"),
  g("serak", "Suara serak tanpa sesak", "Hipersensitivitas", "Sedang"),
  g("mengi", "Mengi tanpa hipoksia", "Hipersensitivitas", "Sedang"),
  g("ruam-luas", "Ruam makulopapular luas", "Hipersensitivitas", "Sedang"),
  g("bengkak-sesak", "Bengkak wajah dengan sesak", "Hipersensitivitas", "Berat"),
  g("eritema-hipotensi", "Kulit merah luas dengan hipotensi", "Hipersensitivitas", "Berat"),
  g("edema-laring", "Edema laring, stridor", "Hipersensitivitas", "Berat"),
  g("bronkospasme", "Bronkospasme dengan hipoksia", "Hipersensitivitas", "Berat"),
  g("syok", "Syok anafilaktik", "Hipersensitivitas", "Berat"),
  g("henti-jantung", "Henti napas atau jantung", "Hipersensitivitas", "Berat"),
  g("kulit-melepuh", "Kulit melepuh atau mengelupas", "Hipersensitivitas", "Berat", true),
  g("mukosa", "Luka di mulut, mata, atau kelamin", "Hipersensitivitas", "Berat", true),
  g("ruam-demam", "Ruam dengan demam tinggi atau gangguan organ", "Hipersensitivitas", "Berat", true),
  g("mual", "Mual atau muntah sebentar", "Fisiologis", "Ringan"),
  g("hangat", "Rasa hangat, sakit kepala, atau pusing", "Fisiologis", "Ringan"),
  g("vasovagal", "Vasovagal, pulih sendiri", "Fisiologis", "Ringan"),
  g("muntah-lama", "Muntah berkepanjangan", "Fisiologis", "Sedang"),
  g("nyeri-dada", "Nyeri dada", "Fisiologis", "Sedang"),
  g("vasovagal-terapi", "Vasovagal, membaik dengan terapi", "Fisiologis", "Sedang"),
  g("aritmia", "Aritmia", "Fisiologis", "Berat"),
  g("kejang", "Kejang", "Fisiologis", "Berat"),
  g("vasovagal-berat", "Vasovagal, tidak membaik dengan terapi", "Fisiologis", "Berat"),
];
const PETA_GEJALA = new Map(GEJALA.map((x) => [x.kode, x]));
export const gejalaDari = (kode: string): Gejala | undefined => PETA_GEJALA.get(kode);

const URUT: Record<Derajat, number> = { TidakDiketahui: 0, Ringan: 1, Sedang: 2, Berat: 3 };
export const lebihBerat = (a: Derajat, b: Derajat): boolean => URUT[a] > URUT[b];

/** Gejala → jenis + derajat (gejala terberat menentukan). null = tidak ada gejala dikenal. */
export function nilaiGejala(kode: readonly string[]): { jenis: JenisReaksi; derajat: Derajat; bahayaKulit: boolean } | null {
  const xs = kode.flatMap((k) => gejalaDari(k) ?? []);
  if (!xs.length) return null;
  return {
    jenis: xs.some((x) => x.jenis === "Hipersensitivitas") ? "Hipersensitivitas" : "Fisiologis",
    derajat: xs.reduce<Derajat>((t, x) => (lebihBerat(x.derajat, t) ? x.derajat : t), "Ringan"),
    bahayaKulit: xs.some((x) => x.bahayaKulit),
  };
}

export const PENANGANAN: Record<string, string> = {
  observasi: "Observasi saja", oksigen: "Oksigen", cairan: "Cairan IV", antihistamin: "Antihistamin",
  adrenalin: "Adrenalin IM", bronkodilator: "Bronkodilator", steroid: "Kortikosteroid", resusitasi: "Resusitasi",
};
export const LUARAN = ["Pulih", "PulihDiobservasi", "Dirawat", "Meninggal", "TidakDiketahui"] as const;
export type Luaran = (typeof LUARAN)[number];
export const LABEL_LUARAN: Record<Luaran, string> = {
  Pulih: "Pulih", PulihDiobservasi: "Membaik, masih diobservasi", Dirawat: "Perlu dirawat", Meninggal: "Meninggal", TidakDiketahui: "Tidak diketahui",
};

// ── Pencegahan ──────────────────────────────────────────────────────────────

export const PENCEGAHAN = ["gantiZat", "observasi30", "premedikasi", "timResusitasi", "hidrasi", "jedaMetformin", "instruksiTertulis"] as const;
export type Pencegahan = (typeof PENCEGAHAN)[number];
export const LABEL_PENCEGAHAN: Record<Pencegahan, string> = {
  gantiZat: "Ganti zat kontras",
  observasi30: "Observasi minimal 30 menit, akses IV tetap terpasang",
  premedikasi: "Premedikasi",
  timResusitasi: "Tim resusitasi siap di lokasi",
  hidrasi: "Hidrasi NaCl 0,9%",
  jedaMetformin: "Hentikan metformin 48 jam, lanjutkan setelah fungsi ginjal diperiksa",
  instruksiTertulis: "Beri instruksi tertulis soal reaksi lambat",
};

export const REGIMEN = ["prednison", "metilprednisolon", "ivCepat"] as const;
export type Regimen = (typeof REGIMEN)[number];
export const DETAIL_REGIMEN: Record<Regimen, { nama: string; jadwal: readonly (readonly [string, string])[] }> = {
  prednison: { nama: "Prednison oral", jadwal: [["13, 7, dan 1 jam sebelum", "Prednison 50 mg per oral"], ["1 jam sebelum", "Setirizin 10 mg oral atau difenhidramin 50 mg IV/oral"]] },
  metilprednisolon: { nama: "Metilprednisolon oral", jadwal: [["12 dan 2 jam sebelum", "Metilprednisolon 32 mg per oral"], ["1 jam sebelum", "Setirizin 10 mg oral atau difenhidramin 50 mg IV/oral"]] },
  ivCepat: { nama: "Dipercepat, IV", jadwal: [["4 jam sebelum", "Metilprednisolon 40 mg IV atau hidrokortison 200 mg IV"], ["1 jam sebelum", "Difenhidramin 50 mg IV atau setirizin 10 mg oral"]] },
};
