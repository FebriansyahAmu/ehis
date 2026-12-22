// Rencana kunjungan pasien lama: penjamin, poliklinik, dan dokter diisi sistem dari surat kontrol atau
// rujukan yang masih berlaku, pasien tinggal memeriksa. Murni: data pasien dan waktu dikirim pemanggil.

import { DOKTER_ONSITE, listDokterByPoli, sisaKuota, type DokterOnsite } from "../onsiteMock";
import type { CaraBayar } from "../types";

/** Dasar kunjungan BPJS. */
export interface Dasar {
  jenis: "kontrol" | "rujukan";
  nomor: string;
  poliKode: string;
  /** Hanya surat kontrol yang menyebut dokternya. */
  kodeDokter?: string;
  /** Fasilitas kesehatan yang merujuk. */
  asal?: string;
  /** ISO. Surat kontrol: tanggal kontrolnya. Rujukan: berlaku sampai. */
  tanggal: string;
}

export interface PasienAnjungan {
  noRM: string;
  nik: string;
  nama: string;
  tglLahir: string;
  kontak: string;
  /** null = kartu BPJS belum tercatat. */
  bpjs: { noKartu: string; aktif: boolean } | null;
  /** Penjamin terakhir selain BPJS dan Umum, mis. asuransi. Hanya bisa dipakai lewat loket. */
  penjaminLain?: string;
  /** Surat kontrol dan rujukan yang berlaku hari ini. */
  dasar: Dasar[];
}

export interface Rencana {
  caraBayar: CaraBayar;
  poliKode: string | null;
  /** Dokter yang diinginkan. Kuotanya bisa saja penuh: periksa dengan `adaKuota`. */
  kodeDokter: string | null;
  /** Dokter dipilihkan sistem, bukan oleh pasien atau surat kontrol. */
  dokterOtomatis: boolean;
  dasar: Dasar | null;
}

/** Yang berlaku pada `hariIni` (ISO), surat kontrol lebih dulu. */
export function dasarBerlaku(daftar: readonly Dasar[], hariIni: string): Dasar[] {
  return daftar
    .filter((d) => (d.jenis === "kontrol" ? d.tanggal === hariIni : d.tanggal >= hariIni))
    .sort((a, b) => Number(b.jenis === "kontrol") - Number(a.jenis === "kontrol"));
}

export const cariDokter = (kode: string | null | undefined): DokterOnsite | undefined => DOKTER_ONSITE.find((d) => d.kode === kode);

export function adaKuota(kode: string | null, caraBayar: CaraBayar): boolean {
  const d = cariDokter(kode);
  return d !== undefined && sisaKuota(d, caraBayar) > 0;
}

const menit = (jam: string) => Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3, 5));

/** Dokter poli yang bisa melayani paling cepat; yang jam praktiknya sudah lewat hanya dipakai bila tidak ada yang lain. */
export function pilihDokter(poliKode: string, caraBayar: CaraBayar, kini: Date): string | null {
  const sekarang = kini.getHours() * 60 + kini.getMinutes();
  const calon = listDokterByPoli(poliKode)
    .filter((d) => sisaKuota(d, caraBayar) > 0)
    .map((d) => {
      const terisi = caraBayar === "BPJS" ? d.terisiJKN : d.terisiNonJKN;
      return { kode: d.kode, tutup: menit(d.jamPraktik.slice(-5)) <= sekarang, giliran: Math.max(sekarang, menit(d.jamMulai) + terisi * d.menitPerPasien) };
    })
    .sort((a, b) => Number(a.tutup) - Number(b.tutup) || a.giliran - b.giliran);
  return calon[0]?.kode ?? null;
}

const penjaminAwal = (p: PasienAnjungan): CaraBayar => (p.bpjs?.aktif ? "BPJS" : "Umum");

/** Rencana dari satu surat kontrol/rujukan; tanpa keduanya, poliklinik dipilih pasien. */
export function susunRencana(p: PasienAnjungan, dasar: Dasar | null, kini: Date): Rencana {
  const caraBayar = penjaminAwal(p);
  if (!dasar) return { caraBayar, poliKode: null, kodeDokter: null, dokterOtomatis: false, dasar: null };
  return {
    caraBayar, poliKode: dasar.poliKode, dasar,
    kodeDokter: dasar.kodeDokter ?? pilihDokter(dasar.poliKode, caraBayar, kini),
    dokterOtomatis: dasar.kodeDokter === undefined,
  };
}

/** Rujukan yang harus dipilih pasien sendiri: lebih dari satu dan tidak ada surat kontrol hari ini. */
export function perluPilihRujukan(p: PasienAnjungan): boolean {
  return penjaminAwal(p) === "BPJS" && p.dasar.length > 1 && p.dasar[0].jenis === "rujukan";
}

export function rencanaAwal(p: PasienAnjungan, kini: Date): Rencana {
  return susunRencana(p, penjaminAwal(p) === "BPJS" ? (p.dasar[0] ?? null) : null, kini);
}

/** Dokter pilihan pasien tetap dipertahankan walau kuotanya penuh; hanya pilihan sistem yang diganti diam-diam. */
export function gantiPenjamin(r: Rencana, caraBayar: CaraBayar, kini: Date): Rencana {
  const cariLagi = r.dokterOtomatis && r.poliKode !== null && !adaKuota(r.kodeDokter, caraBayar);
  return { ...r, caraBayar, kodeDokter: cariLagi && r.poliKode ? pilihDokter(r.poliKode, caraBayar, kini) : r.kodeDokter };
}

/** Pindah poliklinik melepas rujukan poli lama dan memakai rujukan poli barunya bila ada. */
export function pilihTujuan(r: Rencana, dokter: DokterOnsite, p: PasienAnjungan): Rencana {
  const cocok = (d: Dasar | null | undefined) => d?.poliKode === dokter.poliKode;
  return {
    ...r, poliKode: dokter.poliKode, kodeDokter: dokter.kode, dokterOtomatis: false,
    dasar: cocok(r.dasar) ? r.dasar : (p.dasar.find(cocok) ?? null),
  };
}

/** Surat kontrol/rujukan yang benar-benar dipakai: pasien Umum tidak memakainya. */
export const dasarDipakai = (r: Rencana): Dasar | null => (r.caraBayar === "BPJS" ? r.dasar : null);
