import { describe, expect, it } from "vitest";
import type { PegawaiDTO } from "@/lib/schemas/pegawai";
import { PEGAWAI_KOSONG, dariPegawai, galatPegawai, pegawaiBaru, perubahanPegawai, type IsianPegawai } from "./isianPegawai";

const LENGKAP: IsianPegawai = {
  ...PEGAWAI_KOSONG,
  nik: "7371010101900001", nip: "P-001", namaLengkap: " Dewi Lestari ", jenisKelamin: "P", statusPegawai: "ASN", profesi: "Perawat",
  tanggalLahir: "01/02/1990", unitKerja: ["IGD", "Rawat Inap"],
};

const TERSIMPAN = {
  nip: "P-001", namaLengkap: "Dewi Lestari", gelarDepan: null, gelarBelakang: "S.Kep", jenisKelamin: "P", agama: "Islam", tempatLahir: null,
  tanggalLahir: "1990-02-01", statusPegawai: "ASN", profesi: "Dokter Spesialis", spesialistik: "Anak (Sp.A)", unitKerja: "IGD, Rawat Inap",
  noHp: "0812345678", email: "dewi@rs.id", alamat: null,
} as PegawaiDTO;

describe("pegawai baru", () => {
  it("menunjuk isian wajib yang kosong dalam bahasa petugas", () => {
    expect(galatPegawai(PEGAWAI_KOSONG, true)).toEqual({
      nik: "Isi NIK", nip: "Isi NIP", namaLengkap: "Isi nama lengkap", jenisKelamin: "Pilih jenis kelamin",
      statusPegawai: "Pilih status pegawai", profesi: "Pilih profesi",
    });
    expect(galatPegawai(LENGKAP, true)).toEqual({});
  });

  it("menahan spesialis tanpa bidang, tanggal yang tidak ada, email, dan nomor HP yang salah", () => {
    const galat = galatPegawai({ ...LENGKAP, profesi: "Dokter Spesialis", tanggalLahir: "31/02/1990", email: "dewi@", noHp: "abc" }, true);
    expect(Object.keys(galat).toSorted()).toEqual(["email", "noHp", "spesialistik", "tanggalLahir"]);
  });

  it("mengirim nilai rapi tanpa isian kosong", () => {
    expect(pegawaiBaru(LENGKAP)).toEqual({
      nik: LENGKAP.nik, nip: "P-001", namaLengkap: "Dewi Lestari", jenisKelamin: "P", statusPegawai: "ASN", profesi: "Perawat",
      tanggalLahir: "1990-02-01", unitKerja: "IGD, Rawat Inap",
    });
  });
});

describe("ubah pegawai", () => {
  const awal = dariPegawai(TERSIMPAN);

  it("tidak meminta NIK dan tidak mengirim apa pun bila tidak ada yang berubah", () => {
    expect(galatPegawai(awal, false)).toEqual({});
    expect(perubahanPegawai(awal, { ...awal, namaLengkap: "Dewi Lestari " }, 3)).toBeNull();
  });

  it("mengirim hanya yang berubah, dan mengosongkan yang dihapus", () => {
    expect(perubahanPegawai(awal, { ...awal, email: "", unitKerja: ["ICU"] }, 3)).toEqual({ email: null, unitKerja: "ICU", expectedVersion: 3 });
  });

  it("melepas spesialistik saat profesinya bukan dokter spesialis", () => {
    expect(perubahanPegawai(awal, { ...awal, profesi: "Dokter" }, 3)).toEqual({ profesi: "Dokter", spesialistik: null, expectedVersion: 3 });
  });
});
