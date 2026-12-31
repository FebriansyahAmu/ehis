import { describe, expect, it } from "vitest";
import { waktuMasukIntensif, waktuMasukJenis } from "./masuk";

const hari = (tanggal: number) => new Date(Date.UTC(2026, 11, tanggal, 3));
const pindah = (dariKelas: string | null, keKelas: string, selesaiAt: Date | null) => ({ dariKelas, keKelas, selesaiAt });

describe("waktuMasukIntensif", () => {
  it("memakai waktu mulai dirawat bila pasien langsung masuk ICU", () => {
    expect(waktuMasukIntensif([], hari(10))).toEqual(hari(10));
  });

  it("memakai waktu pindah dari bangsal atau IGD", () => {
    expect(waktuMasukIntensif([pindah("Kelas_1", "ICU", hari(12))], hari(10))).toEqual(hari(12));
    expect(waktuMasukIntensif([pindah(null, "HCU", hari(11))], hari(10))).toEqual(hari(11));
  });

  it("tidak mengulang hitungan saat pindah antar ruangan intensif", () => {
    expect(waktuMasukIntensif([pindah("Kelas_1", "ICU", hari(12)), pindah("ICU", "HCU", hari(14))], hari(10))).toEqual(hari(12));
  });

  it("menghitung ulang bila pasien kembali ke ICU", () => {
    const riwayat = [pindah("Kelas_1", "ICU", hari(12)), pindah("ICU", "Kelas_1", hari(14)), pindah("Kelas_1", "ICU", hari(16))];
    expect(waktuMasukIntensif(riwayat, hari(10))).toEqual(hari(16));
  });

  it("mengabaikan perpindahan yang masih diajukan", () => {
    expect(waktuMasukIntensif([pindah("Kelas_1", "ICU", null)], hari(10))).toEqual(hari(10));
  });
});

describe("waktuMasukJenis", () => {
  const riwayat = [pindah("Kelas_1", "ICU", hari(12)), pindah("ICU", "ICU", hari(13)), pindah("ICU", "HCU", hari(14))];

  it("dihitung per jenis ruangan, dan tidak berubah saat pindah ke ruangan yang jenisnya sama", () => {
    expect(waktuMasukJenis(riwayat, hari(10), "ICU")).toEqual(hari(12));
    expect(waktuMasukJenis(riwayat, hari(10), "HCU")).toEqual(hari(14));
  });
});
