import { describe, expect, it } from "vitest";
import { cekTanggalKontrol, selisihHari, statusPulangDariDisposisi, tahapPulang, tambahHari } from "./pulangSep";

const dasar = { selesai: true, bpjs: true, disposisiJenis: "Pulang", tglKeluar: "2026-12-18", sepTerbit: true, sepTglPulang: "2026-12-18" };

describe("tahapPulang", () => {
  it("belum selesai mengunci semua", () => {
    expect(tahapPulang({ ...dasar, selesai: false })).toBe("belum-selesai");
  });
  it("BPJS tanpa SEP / belum update / berubah", () => {
    expect(tahapPulang({ ...dasar, sepTerbit: false })).toBe("tanpa-sep");
    expect(tahapPulang({ ...dasar, sepTglPulang: null })).toBe("perlu-update");
    expect(tahapPulang({ ...dasar, sepTglPulang: "2026-12-17" })).toBe("berubah");
  });
  it("non-BPJS tidak butuh SEP", () => {
    expect(tahapPulang({ ...dasar, bpjs: false, sepTerbit: false, sepTglPulang: null })).toBe("siap");
  });
  it("meninggal tidak menerbitkan surat kontrol", () => {
    expect(tahapPulang({ ...dasar, disposisiJenis: "Meninggal" })).toBe("meninggal");
  });
  it("siap bila tanggal SEP sama dengan tanggal keluar", () => {
    expect(tahapPulang(dasar)).toBe("siap");
  });
});

describe("tanggal", () => {
  it("tambah & selisih hari lintas bulan/tahun", () => {
    expect(tambahHari("2026-12-30", 3)).toBe("2027-01-02");
    expect(selisihHari("2026-12-30", "2027-01-02")).toBe(3);
  });
  it("tanggal kontrol harus sesudah pulang dan tidak lampau", () => {
    expect(cekTanggalKontrol("2026-12-18", "2026-12-18", "2026-12-18")).toMatch(/sesudah/);
    expect(cekTanggalKontrol("2026-12-19", "2026-12-18", "2026-12-20")).toMatch(/masa lalu/);
    expect(cekTanggalKontrol("2026-12-25", "2026-12-18", "2026-12-19")).toBeNull();
  });
  it("status pulang dari disposisi", () => {
    expect(statusPulangDariDisposisi("Pulang")).toBe("1");
    expect(statusPulangDariDisposisi("APS")).toBe("3");
    expect(statusPulangDariDisposisi("Meninggal")).toBe("4");
    expect(statusPulangDariDisposisi("Rujuk")).toBe("5");
    expect(statusPulangDariDisposisi("Rawat_Inap")).toBeNull();
  });
});
