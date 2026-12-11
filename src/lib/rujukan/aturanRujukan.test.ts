import { describe, expect, it } from "vitest";
import { periksaIsian, tambahHari } from "./aturanRujukan";
import type { RujukanEksternalInput } from "@/lib/schemas/rujukanEksternal/rujukanEksternal";

const dasar: RujukanEksternalInput = {
  tglRujukan: "2026-12-12",
  tglRencanaKunjungan: "2026-12-14",
  jnsPelayanan: "2",
  tipeRujukan: "0",
  catatan: "",
  tujuanRujukan: { kode: "0001R010", nama: "RS Citra Husada" },
  poliTujuan: { kode: "JAN", nama: "Jantung" },
  diagnosa: { kode: "I21.0" },
};
const jkn = { jenis: "jkn" as const, hariIni: "2026-12-12", tglSep: "2026-12-11" };

describe("tambahHari", () => {
  it("melintasi akhir bulan & tahun", () => {
    expect(tambahHari("2026-12-12", 90)).toBe("2027-03-12");
    expect(tambahHari("2028-02-28", 1)).toBe("2028-02-29");
  });
});

describe("periksaIsian — V-Claim Rujukan/2.0/insert", () => {
  it("isian lengkap JKN valid", () => {
    expect(periksaIsian(dasar, jkn)).toEqual({});
  });

  it("tanggal: tidak boleh melewati hari ini / sebelum SEP / rencana sebelum rujukan / lewat 90 hari", () => {
    expect(periksaIsian({ ...dasar, tglRujukan: "2026-12-13", tglRencanaKunjungan: "2026-12-13" }, jkn).tglRujukan).toBeDefined();
    expect(periksaIsian({ ...dasar, tglRujukan: "2026-12-10" }, jkn).tglRujukan).toBeDefined();
    expect(periksaIsian({ ...dasar, tglRencanaKunjungan: "2026-12-11" }, jkn).tglRencanaKunjungan).toBeDefined();
    expect(periksaIsian({ ...dasar, tglRencanaKunjungan: "2027-03-12" }, jkn)).toEqual({});
    expect(periksaIsian({ ...dasar, tglRencanaKunjungan: "2027-03-13" }, jkn).tglRencanaKunjungan).toBeDefined();
  });

  it("JKN: ppkDirujuk 8 karakter & poli wajib kecuali PRB", () => {
    expect(periksaIsian({ ...dasar, tujuanRujukan: { kode: "", nama: "RS Lain" } }, jkn).tujuanRujukan).toBeDefined();
    expect(periksaIsian({ ...dasar, poliTujuan: { kode: "", nama: "" } }, jkn).poliTujuan).toBeDefined();
    const prb = { ...dasar, tipeRujukan: "2" as const, poliTujuan: { kode: "", nama: "" }, tujuanRujukan: { kode: "0001P001", nama: "PKM Mawar" } };
    expect(periksaIsian(prb, jkn)).toEqual({});
    expect(periksaIsian({ ...prb, jnsPelayanan: "1" }, jkn).jnsPelayanan).toBeDefined();
  });

  it("umum: faskes boleh di luar referensi (tanpa kode), poli opsional", () => {
    const umum = { jenis: "umum" as const, hariIni: "2026-12-12" };
    const isian = { ...dasar, tujuanRujukan: { kode: "", nama: "RS Swasta Sehat" }, poliTujuan: { kode: "", nama: "" } };
    expect(periksaIsian(isian, umum)).toEqual({});
    expect(periksaIsian({ ...isian, tujuanRujukan: { kode: "", nama: "RS" } }, umum).tujuanRujukan).toBeDefined();
  });
});
