import { describe, expect, it } from "vitest";
import { diIntensifPada, kembaliCepat, masukIntensif, masukJenis, namaRuanganPada, sambungAdmisi, sejakMasuk } from "./masuk";

const hari = (tanggal: number) => new Date(Date.UTC(2026, 11, tanggal, 3));
const pindah = (dariKelas: string | null, keKelas: string, selesaiAt: Date | null, id?: string) => ({ id, dariKelas, keKelas, selesaiAt });
const rawat = (...riwayat: ReturnType<typeof pindah>[]) => ({ mulaiAt: hari(10), pindah: riwayat });

describe("masukIntensif", () => {
  it("memakai waktu mulai dirawat bila pasien langsung masuk ICU", () => {
    expect(masukIntensif(rawat())).toEqual({ pada: hari(10), mutasiId: null });
  });

  it("memakai waktu pindah dari bangsal atau IGD", () => {
    expect(masukIntensif(rawat(pindah("Kelas_1", "ICU", hari(12), "m1")))).toEqual({ pada: hari(12), mutasiId: "m1" });
    expect(masukIntensif(rawat(pindah(null, "HCU", hari(11)))).pada).toEqual(hari(11));
  });

  it("tidak mengulang hitungan saat pindah antar ruangan intensif", () => {
    expect(masukIntensif(rawat(pindah("Kelas_1", "ICU", hari(12)), pindah("ICU", "HCU", hari(14)))).pada).toEqual(hari(12));
  });

  it("menghitung ulang bila pasien kembali ke ICU", () => {
    const riwayat = rawat(pindah("Kelas_1", "ICU", hari(12)), pindah("ICU", "Kelas_1", hari(14)), pindah("Kelas_1", "ICU", hari(16)));
    expect(masukIntensif(riwayat).pada).toEqual(hari(16));
  });

  it("mengabaikan perpindahan yang masih diajukan", () => {
    expect(masukIntensif(rawat(pindah("Kelas_1", "ICU", null))).pada).toEqual(hari(10));
  });
});

describe("nama ruangan pada suatu waktu", () => {
  const bernama = [
    { dariKelas: "Kelas_1", keKelas: "ICU", selesaiAt: hari(12), dariRuanganNama: "Melati", keRuanganNama: "ICU 1" },
    { dariKelas: "ICU", keKelas: "HCU", selesaiAt: hari(14), dariRuanganNama: "ICU 1", keRuanganNama: "HCU 1" },
  ];

  it("mengikuti perpindahannya, bukan ruangannya sekarang", () => {
    expect([11, 13, 15].map((tanggal) => namaRuanganPada(bernama, hari(tanggal), "HCU 1"))).toEqual(["Melati", "ICU 1", "HCU 1"]);
  });

  it("memakai ruangan sekarang bila belum pernah pindah", () => {
    expect(namaRuanganPada([], hari(11), "ICU 1")).toBe("ICU 1");
  });
});

describe("masukJenis", () => {
  const riwayat = rawat(pindah("Kelas_1", "ICU", hari(12)), pindah("ICU", "ICU", hari(13)), pindah("ICU", "HCU", hari(14)));

  it("dihitung per jenis ruangan, dan tidak berubah saat pindah ke ruangan yang jenisnya sama", () => {
    expect(masukJenis(riwayat, "ICU").pada).toEqual(hari(12));
    expect(masukJenis(riwayat, "HCU").pada).toEqual(hari(14));
  });
});

describe("diIntensifPada", () => {
  const riwayat = rawat(pindah("ICU", "Kelas_1", hari(14)), pindah("Kelas_1", "HCU", hari(16)), pindah("HCU", "Kelas_2", null));

  it("mengikuti ruangan pasien pada jam pengukurannya, bukan ruangannya sekarang", () => {
    expect([12, 15, 17].map((tanggal) => diIntensifPada(riwayat, hari(tanggal)))).toEqual([true, false, true]);
    expect(diIntensifPada(riwayat, hari(14))).toBe(false);
  });

  it("pasien yang belum pernah pindah tidak dianggap pernah di ruang intensif", () => {
    expect(diIntensifPada(rawat(), hari(12))).toBe(false);
  });
});

describe("kembaliCepat", () => {
  const keluar = [pindah("Kelas_1", "ICU", hari(12)), pindah("ICU", "HCU", hari(13)), pindah("HCU", "Kelas_1", hari(14))];

  it("menghitung jam sejak pasien terakhir keluar dari ruangan intensif", () => {
    expect(kembaliCepat(rawat(...keluar), hari(16))).toBe(48);
    expect(kembaliCepat(rawat(...keluar), hari(17))).toBe(72);
  });

  it("kosong bila sudah lebih dari 72 jam atau pasien belum pernah keluar", () => {
    expect(kembaliCepat(rawat(...keluar), hari(18))).toBeNull();
    expect(kembaliCepat(rawat(...keluar.slice(0, 2)), hari(14))).toBeNull();
    expect(kembaliCepat(rawat(), hari(14))).toBeNull();
  });
});

describe("sambungAdmisi", () => {
  const igd = rawat(pindah(null, "ICU", hari(11), "m-igd"));

  it("pasien IGD yang diadmisi di bed ICU yang sama tetap dihitung sejak masuk ICU", () => {
    expect(masukIntensif(sambungAdmisi(igd, { mulaiAt: hari(12), pindah: [], kelas: "ICU" }))).toEqual({ pada: hari(11), mutasiId: "m-igd" });
  });

  it("pasien yang diadmisi ke bangsal lalu kembali ke ICU dihitung sejak kembali", () => {
    const ranap = { mulaiAt: hari(12), pindah: [pindah("Kelas_1", "ICU", hari(14), "m-ri")], kelas: "ICU" };
    expect(masukIntensif(sambungAdmisi(igd, ranap))).toEqual({ pada: hari(14), mutasiId: "m-ri" });
  });
});

describe("sejakMasuk", () => {
  const masuk = { pada: hari(12), mutasiId: "m1" };

  it("menyertakan jawaban Terima untuk permintaan yang membawa pasien masuk, walaupun dijawab sebelum pasien tiba", () => {
    expect(sejakMasuk(masuk, { pada: hari(11), jawaban: "Terima", mutasiId: "m1" })).toBe(true);
    expect(sejakMasuk(masuk, { pada: hari(11), jawaban: "Terima", mutasiId: "m0" })).toBe(false);
    expect(sejakMasuk(masuk, { pada: hari(11), jawaban: "Tunda", mutasiId: "m1" })).toBe(false);
    expect(sejakMasuk(masuk, { pada: hari(11), jawaban: null, mutasiId: null })).toBe(false);
    expect(sejakMasuk(masuk, { pada: hari(12), jawaban: null, mutasiId: null })).toBe(true);
  });
});
