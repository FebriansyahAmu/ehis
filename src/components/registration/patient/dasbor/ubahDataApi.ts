// Adapter dialog "Ubah data pasien": PatientDTO → FormState (bentuk form Pasien Baru, agar langkah
// Data sosial & Alamat dipakai ulang) dan FormState → CompletePatientInput (PATCH /patients/:id).
// • Hanya isian yang BERUBAH yang dikirim (+ expectedVersion) — isian yang tak tersentuh tidak
//   ditimpa, termasuk golongan darah tanpa rhesus & kode wilayah yang tak ada di DTO.
// • Kode wilayah dikirim hanya bila wilayah dipilih ulang dari master (kodeWilayah terisi); level di
//   bawah pilihan dikosongkan agar kode lama tak tertinggal.
// • Email & No. HP tak bisa dikosongkan lewat API (validasi server min. panjang) → ditolak di form.

import type { CompletePatientInput, PatientDTO } from "@/lib/api/patients";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import { masihPerkiraan, namaSementara } from "@/lib/pasien/identitas";
import {
  INITIAL_FORM, validateStep, type Errors, type FormState, type Medan,
} from "../../pasien-baru/pasienBaruTypes";

type AlamatInput = NonNullable<CompletePatientInput["alamatKtp"]>;
type SP = NonNullable<CompletePatientInput["statusPerkawinan"]>;

const SP_FORM: Record<string, string> = { BelumKawin: "Belum Menikah", Kawin: "Menikah", CeraiHidup: "Cerai Hidup", CeraiMati: "Cerai Mati" };
const SP_API: Record<string, SP> = { "Belum Menikah": "BelumKawin", Menikah: "Kawin", "Cerai Hidup": "CeraiHidup", "Cerai Mati": "CeraiMati" };

/** Golongan + rhesus → opsi form ("A+", "O-", "Tidak Diketahui"). Tanpa rhesus → "" (tak terwakili). */
function golKeForm(gol: string | null, rh: string | null): string {
  if (!gol) return "";
  if (gol === "TidakDiketahui") return "Tidak Diketahui";
  if (rh === "Positif") return `${gol}+`;
  if (rh === "Negatif") return `${gol}-`;
  return "";
}

function golKeApi(v: string): Pick<CompletePatientInput, "golonganDarah" | "rhesus"> {
  if (v === "Tidak Diketahui") return { golonganDarah: "TidakDiketahui" };
  const tanda = v.slice(-1);
  const abo = v.slice(0, -1) as NonNullable<CompletePatientInput["golonganDarah"]>;
  return { golonganDarah: abo, rhesus: tanda === "+" ? "Positif" : "Negatif" };
}

export function dtoKeForm(dto: PatientDTO): FormState {
  const ktp = dto.alamat.find((a) => a.jenis === "KTP");
  const dom = dto.alamat.find((a) => a.jenis === "Domisili");
  const kd = dto.kontakDarurat[0];
  return {
    ...INITIAL_FORM,
    identitas: dto.isAnonim ? "Anonim" : dto.isWna ? "WNA" : "WNI",
    gelarDepan: dto.gelarDepan ?? "",
    namaLengkap: dto.nama,
    gelarBelakang: dto.gelarBelakang ?? "",
    namaIbu: dto.namaIbu ?? "",
    kewarganegaraan: dto.kewarganegaraan,
    tempatLahir: dto.tempatLahir ?? "",
    tanggalLahir: dto.tanggalLahir?.slice(0, 10) ?? "",
    gender: dto.gender,
    golonganDarah: golKeForm(dto.golonganDarah, dto.rhesus),
    statusPerkawinan: dto.statusPerkawinan ? SP_FORM[dto.statusPerkawinan] ?? "" : "",
    agama: dto.agama ?? "",
    pekerjaan: dto.pekerjaan ?? "",
    pendidikan: dto.pendidikan ?? "",
    suku: dto.suku ?? "",
    catatanIdentitas: dto.catatanIdentitas ?? "",
    alamat: ktp?.alamat ?? "",
    rtRw: ktp?.rtRw ?? "",
    kodePos: ktp?.kodePos ?? "",
    provinsi: ktp?.provinsiNama ?? "",
    kota: ktp?.kotaNama ?? "",
    kecamatan: ktp?.kecamatanNama ?? "",
    kelurahan: ktp?.kelurahanNama ?? "",
    kodeWilayah: "",
    samaAlamat: dom ? "tidak" : "ya",
    alamatDomisili: dom?.alamat ?? "",
    rtRwDomisili: dom?.rtRw ?? "",
    kodePosDomisili: dom?.kodePos ?? "",
    provinsiDomisili: dom?.provinsiNama ?? "",
    kotaDomisili: dom?.kotaNama ?? "",
    kecamatanDomisili: dom?.kecamatanNama ?? "",
    kelurahanDomisili: dom?.kelurahanNama ?? "",
    kodeWilayahDomisili: "",
    noHp: dto.noHp ?? "",
    email: dto.email ?? "",
    kontakDaruratNama: kd?.nama ?? "",
    kontakDaruratHubungan: kd?.hubungan ?? "",
    kontakDaruratNoHp: kd?.noHp ?? "",
    alergi: dto.alergiAwal.map((a) => ({ nama: a.nama, reaksi: a.reaksi ?? "", tingkat: a.tingkat ?? "" })),
  };
}

export type TabUbah = "identitas" | "sosial" | "alamat" | "kontak";

/** Isian yang bisa diubah per tab (urutan = urutan fokus galat). */
export const MEDAN_TAB: Record<TabUbah, readonly Medan[]> = {
  identitas: ["nik", "namaLengkap", "gelarDepan", "gelarBelakang", "namaIbu", "tempatLahir", "tanggalLahir", "gender"],
  sosial: ["golonganDarah", "statusPerkawinan", "agama", "pendidikan", "pekerjaan", "suku", "catatanIdentitas"],
  alamat: [
    "alamat", "rtRw", "kodePos", "provinsi", "kota", "kecamatan", "kelurahan", "kodeWilayah", "samaAlamat",
    "alamatDomisili", "rtRwDomisili", "kodePosDomisili", "provinsiDomisili", "kotaDomisili", "kecamatanDomisili",
    "kelurahanDomisili", "kodeWilayahDomisili",
  ],
  kontak: ["noHp", "email"],
};

const URUTAN_TAB: readonly TabUbah[] = ["identitas", "sosial", "alamat", "kontak"];
const MEDAN_KTP: readonly Medan[] = ["alamat", "rtRw", "kodePos", "provinsi", "kota", "kecamatan", "kelurahan", "kodeWilayah"];
const MEDAN_DOM: readonly Medan[] = [
  "alamatDomisili", "rtRwDomisili", "kodePosDomisili", "provinsiDomisili", "kotaDomisili", "kecamatanDomisili",
  "kelurahanDomisili", "kodeWilayahDomisili",
];

export const tabDariMedan = (m: Medan): TabUbah | null => URUTAN_TAB.find((t) => MEDAN_TAB[t].includes(m)) ?? null;

/** Isian yang berubah dibanding data awal. */
export function medanBerubah(awal: FormState, kini: FormState): Medan[] {
  return URUTAN_TAB.flatMap((t) => MEDAN_TAB[t]).filter((m) => awal[m] !== kini[m]);
}

export interface DrafUbah {
  awal: FormState;
  form: FormState;
  tab: TabUbah;
  versi: number;
}

export const DRAF_UBAH = jenisDraf<DrafUbah>("ubah-data", "Ubah data pasien");

const KELOMPOK_WILAYAH: readonly (readonly Medan[])[] = [
  ["provinsi", "kota", "kecamatan", "kelurahan", "kodeWilayah"],
  ["provinsiDomisili", "kotaDomisili", "kecamatanDomisili", "kelurahanDomisili", "kodeWilayahDomisili"],
];

export function pasangPerubahan({ awal, form }: Pick<DrafUbah, "awal" | "form">, terbaru: FormState): FormState {
  const berubah = medanBerubah(awal, form);
  const wilayah = KELOMPOK_WILAYAH.filter((kelompok) => kelompok.some((m) => berubah.includes(m))).flat();
  return { ...terbaru, ...Object.fromEntries([...berubah, ...wilayah].map((m) => [m, form[m]])) };
}

const RE_TELP = /^[0-9+\-()\s]{6,20}$/;
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validasi form ubah — aturan wajib selaras pendaftaran (langkah 2 & 3 dipakai ulang). */
export function validasiUbah(awal: FormState, f: FormState): Errors {
  const anon = f.identitas === "Anonim";
  const e: Errors = { ...validateStep(2, f), ...validateStep(3, f) };
  if (!f.namaLengkap.trim()) e.namaLengkap = "Nama wajib diisi";
  if (!f.gender) e.gender = "Pilih jenis kelamin";
  if (!anon) {
    if (!f.tempatLahir.trim()) e.tempatLahir = "Tempat lahir wajib diisi";
    if (!f.tanggalLahir) e.tanggalLahir = "Tanggal lahir wajib diisi";
  } else if (f.nik) {
    if (f.nik.length !== 16) e.nik = "NIK harus 16 digit angka";
    if (namaSementara(f.namaLengkap)) e.namaLengkap = "Ganti nama sementara dengan nama sesuai KTP";
    if (!f.tanggalLahir) e.tanggalLahir = "Tanggal lahir wajib diisi";
    else if (masihPerkiraan(f)) e.tanggalLahir = "Masih tanggal perkiraan. Isi tanggal lahir sesuai KTP";
  }
  const hp = f.noHp.trim();
  if (!hp && (awal.noHp.trim() || !anon)) e.noHp = awal.noHp.trim() ? "No. HP tidak dapat dikosongkan — isi nomor baru" : "No. HP wajib diisi";
  else if (hp && !RE_TELP.test(hp)) e.noHp = "No. HP hanya angka, spasi, +, -, ( ) — 6–20 karakter";
  const em = f.email.trim();
  if (!em && awal.email.trim()) e.email = "Email tidak dapat dikosongkan — isi email baru atau kembalikan";
  else if (em && !RE_EMAIL.test(em)) e.email = "Format email tidak valid";
  return e;
}

/** Galat pertama sesuai urutan tab & isian. */
export function galatPertama(e: Errors): Medan | null {
  for (const t of URUTAN_TAB) for (const m of MEDAN_TAB[t]) if (e[m]) return m;
  const sisa = Object.keys(e) as Medan[];
  return sisa[0] ?? null;
}

function kodeLevel(kodeWilayah: string): Pick<AlamatInput, "provinsiKode" | "kotaKode" | "kecamatanKode" | "kelurahanKode"> {
  const p = kodeWilayah.split(".");
  const ke = (n: number) => (p.length >= n ? p.slice(0, n).join(".") : "");
  return { provinsiKode: ke(1), kotaKode: ke(2), kecamatanKode: ke(3), kelurahanKode: ke(4) };
}

function alamatKeApi(f: FormState, dom: boolean): AlamatInput {
  const v = dom
    ? { alamat: f.alamatDomisili, rtRw: f.rtRwDomisili, kodePos: f.kodePosDomisili, provinsi: f.provinsiDomisili, kota: f.kotaDomisili, kecamatan: f.kecamatanDomisili, kelurahan: f.kelurahanDomisili, kode: f.kodeWilayahDomisili }
    : { alamat: f.alamat, rtRw: f.rtRw, kodePos: f.kodePos, provinsi: f.provinsi, kota: f.kota, kecamatan: f.kecamatan, kelurahan: f.kelurahan, kode: f.kodeWilayah };
  return {
    jenis: dom ? "Domisili" : "KTP",
    alamat: v.alamat.trim(),
    rtRw: v.rtRw.trim(),
    kodePos: v.kodePos.trim(),
    provinsiNama: v.provinsi,
    kotaNama: v.kota,
    kecamatanNama: v.kecamatan,
    kelurahanNama: v.kelurahan,
    ...(v.kode.trim() ? kodeLevel(v.kode.trim()) : {}),
  };
}

/** Patch PATCH /patients/:id — hanya isian berubah. */
export function keInput(awal: FormState, kini: FormState, version: number): CompletePatientInput {
  const beda = (m: Medan) => awal[m] !== kini[m];
  const t = (s: string) => s.trim();
  const input: CompletePatientInput = { expectedVersion: version };
  if (beda("nik") && kini.nik) input.nik = kini.nik;
  if (beda("namaLengkap")) input.nama = t(kini.namaLengkap).toUpperCase();
  if (beda("gelarDepan")) input.gelarDepan = t(kini.gelarDepan);
  if (beda("gelarBelakang")) input.gelarBelakang = t(kini.gelarBelakang);
  if (beda("namaIbu")) input.namaIbu = t(kini.namaIbu).toUpperCase();
  if (beda("tempatLahir")) input.tempatLahir = t(kini.tempatLahir);
  if (beda("tanggalLahir") && kini.tanggalLahir) input.tanggalLahir = kini.tanggalLahir;
  if (beda("gender") && kini.gender) input.gender = kini.gender;
  if (beda("golonganDarah") && kini.golonganDarah) Object.assign(input, golKeApi(kini.golonganDarah));
  if (beda("statusPerkawinan") && SP_API[kini.statusPerkawinan]) input.statusPerkawinan = SP_API[kini.statusPerkawinan];
  if (beda("agama")) input.agama = t(kini.agama);
  if (beda("pendidikan")) input.pendidikan = t(kini.pendidikan);
  if (beda("pekerjaan")) input.pekerjaan = t(kini.pekerjaan);
  if (beda("suku")) input.suku = t(kini.suku);
  if (beda("catatanIdentitas")) input.catatanIdentitas = t(kini.catatanIdentitas);
  if (beda("noHp") && t(kini.noHp)) input.noHp = t(kini.noHp);
  if (beda("email") && t(kini.email)) input.email = t(kini.email);
  if (MEDAN_KTP.some(beda)) input.alamatKtp = alamatKeApi(kini, false);
  if (kini.samaAlamat === "tidak" && (beda("samaAlamat") || MEDAN_DOM.some(beda))) input.alamatDomisili = alamatKeApi(kini, true);
  return input;
}
