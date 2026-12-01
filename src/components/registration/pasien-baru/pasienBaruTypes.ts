// Types, options, and validation for Pendaftaran Pasien Baru (4 langkah).
// Mendukung 3 mode identitas: WNI (NIK) · WNA (paspor) · Anonim (Mr.X / pasien tak dikenal).
// Alamat = kode+nama wilayah Kemendagri (master.Wilayah) — flat + kodeWilayah dotted leaf.
// Tanggal lahir diketik (DD/MM/YYYY) — bukan date picker: tanggal lahir jauh di masa lalu.

/** Mode identitas pasien — menentukan field wajib & jalur dedup di server. */
export type IdentitasMode = "WNI" | "WNA" | "Anonim";

/** Alergi ber-severitas (PMK: reaksi + tingkat) — selaras AlergiInput server. */
export interface AlergiItem { nama: string; reaksi: string; tingkat: string }

export interface FormState {
  identitas: IdentitasMode;

  // ── Langkah 1 — Identitas ──
  gelarDepan: string; namaLengkap: string; gelarBelakang: string; namaIbu: string;
  nik: string; noKK: string; noPaspor: string; kewarganegaraan: string;
  tempatLahir: string; tanggalLahir: string;
  perkiraanUmur: string;                 // Anonim — estimasi umur (tahun) → estimasi tgl lahir
  gender: "L" | "P" | "";

  // ── Langkah 2 — Data sosial ──
  golonganDarah: string; statusPerkawinan: string; agama: string;
  pekerjaan: string; pendidikan: string; suku: string;
  catatanIdentitas: string;              // Anonim — ciri fisik / keterangan identitas

  // ── Langkah 3 — Alamat KTP (wilayah master) + domisili ──
  rtRw: string; alamat: string; kodePos: string;
  provinsi: string; kota: string; kecamatan: string; kelurahan: string; kodeWilayah: string;
  samaAlamat: string;
  alamatDomisili: string; rtRwDomisili: string; kodePosDomisili: string;
  provinsiDomisili: string; kotaDomisili: string; kecamatanDomisili: string; kelurahanDomisili: string; kodeWilayahDomisili: string;

  // ── Langkah 4 — Kontak & alergi ──
  noHp: string; email: string;
  kontakDaruratNama: string; kontakDaruratHubungan: string; kontakDaruratNoHp: string;
  alergiInput: string; alergiReaksi: string; alergiTingkat: string; alergi: AlergiItem[];
}

export type Medan = keyof FormState;
export type Errors = Partial<Record<Medan, string>>;

export const INITIAL_FORM: FormState = {
  identitas: "WNI",
  gelarDepan: "", namaLengkap: "", gelarBelakang: "", namaIbu: "",
  nik: "", noKK: "", noPaspor: "", kewarganegaraan: "WNI",
  tempatLahir: "", tanggalLahir: "", perkiraanUmur: "",
  gender: "",
  golonganDarah: "", statusPerkawinan: "", agama: "",
  pekerjaan: "", pendidikan: "", suku: "",
  catatanIdentitas: "",
  rtRw: "", alamat: "", kodePos: "",
  provinsi: "", kota: "", kecamatan: "", kelurahan: "", kodeWilayah: "",
  samaAlamat: "ya",
  alamatDomisili: "", rtRwDomisili: "", kodePosDomisili: "",
  provinsiDomisili: "", kotaDomisili: "", kecamatanDomisili: "", kelurahanDomisili: "", kodeWilayahDomisili: "",
  noHp: "", email: "",
  kontakDaruratNama: "", kontakDaruratHubungan: "", kontakDaruratNoHp: "",
  alergiInput: "", alergiReaksi: "", alergiTingkat: "", alergi: [],
};

export const GOL_DARAH    = ["A+","A-","B+","B-","AB+","AB-","O+","O-","Tidak Diketahui"];
export const AGAMA_OPT    = ["Islam","Kristen Protestan","Kristen Katolik","Hindu","Buddha","Konghucu","Lainnya"];
export const STATUS_NIKAH = ["Belum Menikah","Menikah","Cerai Hidup","Cerai Mati"];
export const PENDIDIKAN   = ["Tidak Sekolah","SD/Sederajat","SMP/Sederajat","SMA/Sederajat","D3/Sederajat","S1/Sederajat","S2+"];
export const HUBUNGAN     = ["Suami","Istri","Ayah","Ibu","Anak","Kakak","Adik","Saudara","Wali","Lainnya"];
export const TINGKAT_ALERGI = ["Ringan","Sedang","Berat"];

export const LANGKAH = [
  { n: 1, label: "Identitas", ket: "Nama, nomor identitas, kelahiran" },
  { n: 2, label: "Data sosial", ket: "Golongan darah, status, agama" },
  { n: 3, label: "Alamat", ket: "Sesuai KTP & domisili" },
  { n: 4, label: "Kontak", ket: "Kontak, keluarga, alergi" },
] as const;
export const JUMLAH_LANGKAH = LANGKAH.length;

/** Urutan medan per langkah — fokus ke isian salah pertama & pemetaan galat server. */
export const MEDAN_LANGKAH: Record<number, readonly Medan[]> = {
  1: ["namaLengkap", "namaIbu", "nik", "noKK", "noPaspor", "kewarganegaraan", "tempatLahir", "tanggalLahir", "perkiraanUmur", "gender"],
  2: ["golonganDarah", "statusPerkawinan", "agama", "pendidikan", "pekerjaan", "suku", "catatanIdentitas"],
  3: ["alamat", "rtRw", "kodePos", "provinsi", "kota", "alamatDomisili", "provinsiDomisili"],
  4: ["noHp", "email", "kontakDaruratNama", "kontakDaruratHubungan", "kontakDaruratNoHp"],
};

export function langkahMedan(m: Medan): number | null {
  for (const [n, daftar] of Object.entries(MEDAN_LANGKAH)) if (daftar.includes(m)) return Number(n);
  return null;
}

// ── Anonim (Mr.Anonym) helper — nama pseudonim untuk pasien tak dikenal ──
// Nama pasien selalu UPPERCASE → pseudonim pun uppercase agar konsisten.
const ANON_RE = /^(TN|NY)\. ANONYM/i;
export const isAnonName = (s: string) => ANON_RE.test(s.trim());
/** "TN. ANONYM-1432" / "NY. ANONYM-1432" (suffix = HHMM saat generate, agar antar-Mr.Anonym terbedakan). */
export function anonName(gender: "L" | "P" | ""): string {
  const prefix = gender === "P" ? "NY. ANONYM" : "TN. ANONYM";
  const suffix = new Date().toTimeString().slice(0, 5).replace(":", "");
  return `${prefix}-${suffix}`;
}

/** Umur terformat dari ISO tgl lahir → "34 tahun 2 bulan" / "8 bulan 12 hari" (bayi). null bila kosong/invalid/masa depan. */
export function formatUmur(iso: string): string | null {
  if (!iso) return null;
  const dob = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  if (dob > now) return null;
  let years = now.getFullYear() - dob.getFullYear();
  let months = now.getMonth() - dob.getMonth();
  let days = now.getDate() - dob.getDate();
  if (days < 0) { months -= 1; days += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
  if (months < 0) { years -= 1; months += 12; }
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} tahun`);
  if (months > 0) parts.push(`${months} bulan`);
  if (years === 0 && days > 0) parts.push(`${days} hari`);
  return parts.length ? parts.join(" ") : "0 hari";
}

const pad = (n: number) => String(n).padStart(2, "0");
const hariIniYmd = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/** Tanggal kalender sah? (mis. 31/02 ditolak). */
function tanggalAda(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(y, m, 0).getDate();
}

export type HasilTanggal = { ok: true; ymd: string } | { ok: false; pesan: string };

/**
 * Baca tanggal lahir ketikan: "12/03/1990" · "12-3-1990" · "12.03.1990" · "12031990" · "1990-03-12".
 * Tahun wajib 4 digit (2 digit ambigu untuk tanggal lahir). null = kosong.
 */
export function uraiTanggalLahir(teks: string): HasilTanggal | null {
  const s = teks.trim();
  if (!s) return null;
  const contoh = "contoh 12/03/1990";
  let d: number, m: number, y: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const bagian = s.split(/[\s/.\-]+/).filter(Boolean);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (/^\d{8}$/.test(s)) [d, m, y] = [Number(s.slice(0, 2)), Number(s.slice(2, 4)), Number(s.slice(4))];
  else if (bagian.length === 3 && bagian.every((b) => /^\d+$/.test(b))) {
    if (bagian[2].length !== 4) return { ok: false, pesan: `Tulis tahun 4 digit — ${contoh}` };
    [d, m, y] = bagian.map(Number);
  } else return { ok: false, pesan: `Format tanggal tidak dikenali — ${contoh}` };

  if (m < 1 || m > 12) return { ok: false, pesan: `Bulan harus 01–12 — ${contoh}` };
  if (!tanggalAda(y, m, d)) return { ok: false, pesan: "Tanggal tersebut tidak ada di kalender" };
  if (y < 1900) return { ok: false, pesan: "Tahun lahir sebelum 1900 — periksa kembali" };
  const ymd = `${y}-${pad(m)}-${pad(d)}`;
  if (ymd > hariIniYmd()) return { ok: false, pesan: "Tanggal lahir tidak boleh di masa depan" };
  return { ok: true, ymd };
}

/** "1990-03-12" → "12/03/1990". */
export const keTeksTanggal = (ymd: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
};

/**
 * Tanggal lahir & jenis kelamin yang TERSIRAT di NIK (digit 7–12 = DDMMYY; perempuan: DD + 40).
 * Abad ditebak (YY > tahun ini → 1900-an) — hanya SARAN yang harus dikonfirmasi petugas.
 */
export function infoDariNik(nik: string): { tanggalLahir: string; gender: "L" | "P" } | null {
  if (!/^\d{16}$/.test(nik)) return null;
  let dd = Number(nik.slice(6, 8));
  const mm = Number(nik.slice(8, 10));
  const yy = Number(nik.slice(10, 12));
  const gender = dd > 40 ? "P" : "L";
  if (dd > 40) dd -= 40;
  const yyyy = yy > new Date().getFullYear() % 100 ? 1900 + yy : 2000 + yy;
  if (!tanggalAda(yyyy, mm, dd)) return null;
  const ymd = `${yyyy}-${pad(mm)}-${pad(dd)}`;
  return ymd > hariIniYmd() ? null : { tanggalLahir: ymd, gender };
}

const RE_TELP = /^[0-9+\-()\s]{6,20}$/;
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateStep(step: number, f: FormState): Errors {
  const e: Errors = {};
  const anon = f.identitas === "Anonim";
  const wna  = f.identitas === "WNA";

  if (step === 1) {
    if (!f.namaLengkap.trim()) e.namaLengkap = "Nama wajib diisi";
    if (!f.gender)             e.gender      = "Pilih jenis kelamin";
    if (anon) {
      const u = Number(f.perkiraanUmur);
      if (!f.perkiraanUmur.trim() || Number.isNaN(u) || u <= 0 || u > 140) e.perkiraanUmur = "Isi perkiraan umur 1–140 tahun";
    } else {
      if (wna) {
        if (f.noPaspor.trim().length < 4) e.noPaspor = "No. paspor minimal 4 karakter";
        if (!f.kewarganegaraan.trim() || f.kewarganegaraan === "WNI") e.kewarganegaraan = "Isi negara asal pasien";
      } else if (f.nik.length !== 16) e.nik = "NIK harus 16 digit angka";
      if (f.noKK && f.noKK.length !== 16) e.noKK = "No. KK harus 16 digit (atau kosongkan)";
      if (!f.tempatLahir.trim()) e.tempatLahir  = "Tempat lahir wajib diisi";
      if (!f.tanggalLahir)       e.tanggalLahir = "Tanggal lahir wajib diisi";
    }
  }

  if (step === 2 && !anon) {
    if (!f.statusPerkawinan) e.statusPerkawinan = "Pilih status perkawinan";
    if (!f.agama)            e.agama            = "Pilih agama";
  }

  if (step === 3 && !anon) {
    if (!f.alamat.trim()) e.alamat   = "Alamat KTP wajib diisi";
    if (!f.provinsi)      e.provinsi = "Pilih provinsi";
    else if (!f.kota)     e.kota     = "Pilih kota / kabupaten";
    if (f.kodePos && !/^\d{5}$/.test(f.kodePos)) e.kodePos = "Kode pos 5 digit";
    if (f.samaAlamat === "tidak") {
      if (!f.alamatDomisili.trim()) e.alamatDomisili   = "Alamat domisili wajib diisi";
      if (!f.provinsiDomisili)      e.provinsiDomisili = "Pilih provinsi domisili";
    }
  }

  if (step === 4) {
    if (!anon && !f.noHp.trim())                e.noHp = "No. HP wajib diisi";
    else if (f.noHp && !RE_TELP.test(f.noHp))   e.noHp = "No. HP hanya angka, spasi, +, -, ( ) — 6–20 karakter";
    if (f.email && !RE_EMAIL.test(f.email.trim())) e.email = "Format email tidak valid";
    if (!anon) {
      if (!f.kontakDaruratNama.trim()) e.kontakDaruratNama     = "Nama kontak darurat wajib diisi";
      if (!f.kontakDaruratHubungan)    e.kontakDaruratHubungan = "Pilih hubungan dengan pasien";
      if (!f.kontakDaruratNoHp.trim()) e.kontakDaruratNoHp     = "No. HP darurat wajib diisi";
    }
    if (f.kontakDaruratNoHp && !RE_TELP.test(f.kontakDaruratNoHp)) e.kontakDaruratNoHp = "No. HP hanya angka, spasi, +, -, ( ) — 6–20 karakter";
  }

  return e;
}
