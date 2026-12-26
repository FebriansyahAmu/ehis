import { describe, expect, it } from "vitest";
import { galatPemakaian, keperluanPetugasKedua, perluJumlah } from "./sisaObat";

const NARKOTIKA = { narkotika: true, isHAM: false, satuan: "ampul" };
const HAM = { narkotika: false, isHAM: true, satuan: "vial" };
const LENGKAP = { jumlah: null, batch: null, sisa: null, catatan: null };
const dibuang = (cara = "SaluranAir") => ({ jenis: "Dibuang" as const, cara });

describe("pemakaian obat", () => {
  it("narkotika yang diberikan harus dinyatakan habis atau bersisa", () => {
    expect(galatPemakaian({ tanggal: "2026-12-26", status: "Diberikan" }, NARKOTIKA).sisa).toContain("habis terpakai");
    expect(galatPemakaian({ tanggal: "2026-12-26", status: "Diberikan" }, HAM)).toEqual(LENGKAP);
    expect(galatPemakaian({ tanggal: "2026-12-26", status: "Diberikan", sisa: { jenis: "Habis" } }, NARKOTIKA)).toEqual(LENGKAP);
    expect(galatPemakaian({ tanggal: "2026-12-26", status: "Ditolak" }, NARKOTIKA)).toEqual(LENGKAP);
    expect(galatPemakaian({ tanggal: "2026-12-26", status: "Ditolak", sisa: { jenis: "Habis" } }, NARKOTIKA).sisa).toContain("tidak bisa dicatat habis");
  });

  it("cara membuang yang tidak ada di pilihan wajib ditulis", () => {
    expect(galatPemakaian({ tanggal: "2026-12-26", status: "Diberikan", sisa: dibuang("Lainnya"), catatan: " " }, NARKOTIKA).catatan).toContain("Tulis cara membuangnya");
    expect(galatPemakaian({ tanggal: "2026-12-26", status: "Diberikan", sisa: dibuang("Lainnya"), catatan: "Dikembalikan ke Farmasi" }, NARKOTIKA)).toEqual(LENGKAP);
  });

  it("jumlah hanya diminta untuk obat dari ruangan yang terpakai", () => {
    expect(perluJumlah({ status: "Diberikan", sumberObat: "TroliEmergensi" })).toBe(true);
    expect(perluJumlah({ status: "Ditolak", sumberObat: "StokRuangan", sisa: dibuang() })).toBe(true);
    expect(perluJumlah({ status: "Ditolak", sumberObat: "StokRuangan" })).toBe(false);
    expect(perluJumlah({ status: "Diberikan", sumberObat: "ObatPasien" })).toBe(false);
    expect(galatPemakaian({ tanggal: "2026-12-26", status: "Diberikan", sumberObat: "TroliEmergensi" }, HAM).jumlah).toBe("Isi berapa vial yang diambil dari ruangan");
  });

  it("batch narkotika dan High Alert diminta bila troli atau persediaannya terdaftar", () => {
    const dariTroli = { status: "Diberikan", tanggal: "2026-12-26", sumberObat: "TroliEmergensi", jumlah: 1, sisa: { jenis: "Habis" as const } };
    expect(galatPemakaian(dariTroli, NARKOTIKA).batch).toBeNull();
    expect(galatPemakaian({ ...dariTroli, tempatId: "t-1" }, NARKOTIKA).batch).toContain("nomor batch");
    expect(galatPemakaian({ ...dariTroli, tempatId: "t-1" }, { ...HAM, isHAM: false }).batch).toBeNull();
    expect(galatPemakaian({ ...dariTroli, tempatId: "t-1", batch: { kedaluwarsa: "2027-01-31" } }, NARKOTIKA)).toEqual(LENGKAP);
  });

  it("batch yang sudah lewat tanggal wajib diberi keterangan", () => {
    const lewat = { status: "Diberikan", tanggal: "2026-12-26", sumberObat: "StokRuangan", jumlah: 1, batch: { kedaluwarsa: "2026-12-25" } };
    expect(galatPemakaian(lewat, HAM).catatan).toContain("sudah kedaluwarsa");
    expect(galatPemakaian({ ...lewat, catatan: "Terlanjur, sudah dilaporkan ke dokter" }, HAM).catatan).toBeNull();
    expect(galatPemakaian({ ...lewat, batch: { kedaluwarsa: "2026-12-26" } }, HAM).catatan).toBeNull();
  });

  it("satu petugas kedua cukup untuk High Alert sekaligus saksi pembuangan", () => {
    expect(keperluanPetugasKedua({ status: "Diberikan" }, HAM)).toBe("pemberian obat High Alert");
    expect(keperluanPetugasKedua({ status: "Diberikan", sisa: dibuang() }, HAM)).toContain("pembuangan sisanya");
    expect(keperluanPetugasKedua({ status: "Ditolak", sisa: dibuang() }, NARKOTIKA)).toBe("pembuangan sisa obat");
    expect(keperluanPetugasKedua({ status: "Diberikan", sisa: { jenis: "Habis" } }, NARKOTIKA)).toBeNull();
  });
});
