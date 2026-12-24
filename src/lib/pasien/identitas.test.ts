import { describe, expect, it } from "vitest";
import { identitasDiketahui, namaSementara } from "./identitas";

const DIKENAL = { nama: "BUDI SANTOSO", tanggalLahir: "1984-05-02", nik: "3500000205840001" };

describe("identitas pasien", () => {
  it.each([
    ["TN. ANONYM-1432", true],
    ["  ny. anonym-0815", true],
    ["SITI RAHAYU", false],
    ["ANONYM", false],
  ])("nama sementara %s → %s", (nama, hasil) => {
    expect(namaSementara(nama)).toBe(hasil);
  });

  it.each([
    ["nama, tanggal lahir, dan NIK terisi", {}, true],
    ["NIK belum ada", { nik: "" }, false],
    ["tanggal lahir belum ada", { tanggalLahir: "" }, false],
    ["nama masih sementara", { nama: "NY. ANONYM-0815" }, false],
    ["tanggal lahir masih perkiraan umur", { tanggalLahir: "1986-01-01" }, false],
    ["lahir 1 Januari sesuai NIK", { tanggalLahir: "1945-01-01", nik: "3500000101450001" }, true],
    ["lahir 1 Januari seratus tahun lalu", { tanggalLahir: "1925-01-01", nik: "3500000101250001" }, true],
    ["tanggal lahir KTP berbeda dengan NIK", { tanggalLahir: "1984-05-03" }, true],
  ])("%s", (_, ubah, hasil) => {
    expect(identitasDiketahui({ ...DIKENAL, ...ubah })).toBe(hasil);
  });
});
