import { describe, expect, it } from "vitest";
import { galatPemakaian, keperluanPetugasKedua, perluJumlah } from "./sisaObat";

const NARKOTIKA = { narkotika: true, isHAM: false, satuan: "ampul" };
const HAM = { narkotika: false, isHAM: true, satuan: "vial" };
const LENGKAP = { jumlah: null, sisa: null, catatan: null };
const dibuang = (cara = "SaluranAir") => ({ jenis: "Dibuang" as const, cara });

describe("pemakaian obat", () => {
  it("narkotika yang diberikan harus dinyatakan habis atau bersisa", () => {
    expect(galatPemakaian({ status: "Diberikan" }, NARKOTIKA).sisa).toContain("habis terpakai");
    expect(galatPemakaian({ status: "Diberikan" }, HAM)).toEqual(LENGKAP);
    expect(galatPemakaian({ status: "Diberikan", sisa: { jenis: "Habis" } }, NARKOTIKA)).toEqual(LENGKAP);
    expect(galatPemakaian({ status: "Ditolak" }, NARKOTIKA)).toEqual(LENGKAP);
    expect(galatPemakaian({ status: "Ditolak", sisa: { jenis: "Habis" } }, NARKOTIKA).sisa).toContain("tidak bisa dicatat habis");
  });

  it("cara membuang yang tidak ada di pilihan wajib ditulis", () => {
    expect(galatPemakaian({ status: "Diberikan", sisa: dibuang("Lainnya"), catatan: " " }, NARKOTIKA).catatan).toContain("Tulis cara membuangnya");
    expect(galatPemakaian({ status: "Diberikan", sisa: dibuang("Lainnya"), catatan: "Dikembalikan ke Farmasi" }, NARKOTIKA)).toEqual(LENGKAP);
  });

  it("jumlah hanya diminta untuk obat dari ruangan yang terpakai", () => {
    expect(perluJumlah({ status: "Diberikan", sumberObat: "TroliEmergensi" })).toBe(true);
    expect(perluJumlah({ status: "Ditolak", sumberObat: "StokRuangan", sisa: dibuang() })).toBe(true);
    expect(perluJumlah({ status: "Ditolak", sumberObat: "StokRuangan" })).toBe(false);
    expect(perluJumlah({ status: "Diberikan", sumberObat: "ObatPasien" })).toBe(false);
    expect(galatPemakaian({ status: "Diberikan", sumberObat: "TroliEmergensi" }, HAM).jumlah).toBe("Isi berapa vial yang diambil dari ruangan");
  });

  it("satu petugas kedua cukup untuk High Alert sekaligus saksi pembuangan", () => {
    expect(keperluanPetugasKedua({ status: "Diberikan" }, HAM)).toBe("pemberian obat High Alert");
    expect(keperluanPetugasKedua({ status: "Diberikan", sisa: dibuang() }, HAM)).toContain("pembuangan sisanya");
    expect(keperluanPetugasKedua({ status: "Ditolak", sisa: dibuang() }, NARKOTIKA)).toBe("pembuangan sisa obat");
    expect(keperluanPetugasKedua({ status: "Diberikan", sisa: { jenis: "Habis" } }, NARKOTIKA)).toBeNull();
  });
});
