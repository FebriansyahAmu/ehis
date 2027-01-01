import { describe, expect, it } from "vitest";
import type { AreaRawat, UnitKunjungan } from "@/lib/kunjungan/areaRawat";
import { bolehAkses, hakAkses, hasilAkses, keadaanAkses, type Akses, type FaktaAkses, type HakAkses } from "./hakAkses";

const KINI = new Date("2027-01-01T14:00:00Z");
const jamLalu = (jam: number) => new Date(KINI.getTime() - jam * 3_600_000);

const KOSONG: FaktaAkses = {
  profesi: null, dpjp: false, rawatBersama: false, memberiInstruksi: false, pindah: [], areaLanjutan: null, areaKunjunganLain: [], daruratSampai: null,
};

const CARE: Record<AreaRawat, UnitKunjungan> = { IGD: "IGD", RawatJalan: "RawatJalan", RawatInap: "RawatInap", Intensif: "RawatInap" };
const petugas = (...areaKerja: AreaRawat[]) => ({ areaKerja, careUnits: [...new Set(areaKerja.map((a) => CARE[a]))] });
const pasien = (areaRawat: AreaRawat, unit: UnitKunjungan = "RawatInap") => ({ unit, areaRawat });

const hak = (areaKerja: AreaRawat[], di: ReturnType<typeof pasien>, fakta: Partial<FaktaAkses> = {}) =>
  hakAkses(petugas(...areaKerja), di, { ...KOSONG, ...fakta }, KINI);

describe("yang boleh menulis", () => {
  it("petugas area tempat pasien berada", () => {
    expect(hak(["Intensif"], pasien("Intensif"))).toEqual({ jalur: "area", tulis: true, sampai: null });
    expect(hak(["Intensif"], pasien("Intensif", "IGD"))?.tulis).toBe(true);
    expect(hak(["Intensif"], pasien("RawatInap"))).toBeNull();
    expect(hak(["RawatInap"], pasien("Intensif"))).toBeNull();
  });

  it("DPJP dan dokter rawat bersama, di mana pun pasiennya", () => {
    expect(hak(["RawatInap"], pasien("Intensif"), { dpjp: true })?.jalur).toBe("dpjp");
    expect(hak(["RawatJalan"], pasien("Intensif"), { rawatBersama: true })?.jalur).toBe("rawat_bersama");
  });

  it("dokter umum rawat inap di ruangan intensif, tidak sebaliknya", () => {
    expect(hak(["RawatInap"], pasien("Intensif"), { profesi: "Dokter" })?.jalur).toBe("dokter_umum");
    expect(hak(["IGD"], pasien("Intensif"), { profesi: "Dokter" })).toBeNull();
    expect(hak(["RawatInap"], pasien("Intensif"), { profesi: "Dokter Spesialis" })).toBeNull();
    expect(hak(["Intensif"], pasien("RawatInap"), { profesi: "Dokter" })).toBeNull();
  });

  it("petugas area sebelumnya selama 8 jam, lalu tinggal membaca", () => {
    const pindah = (jam: number) => ({ pindah: [{ dariKelas: "Kelas_1", keKelas: "ICU", selesaiAt: jamLalu(jam) }] });
    expect(hak(["RawatInap"], pasien("Intensif"), pindah(7))).toEqual({ jalur: "susulan", tulis: true, sampai: new Date("2027-01-01T15:00:00Z") });
    expect(hak(["RawatInap"], pasien("Intensif"), pindah(8))).toEqual({ jalur: "pernah_merawat", tulis: false, sampai: null });
  });

  it("susulan dihitung dari saat pasien terakhir meninggalkan areanya", () => {
    const pindah = [
      { dariKelas: "Kelas_1", keKelas: "ICU", selesaiAt: jamLalu(40) },
      { dariKelas: "ICU", keKelas: "Kelas_1", selesaiAt: jamLalu(20) },
      { dariKelas: "Kelas_1", keKelas: "ICU", selesaiAt: jamLalu(2) },
    ];
    expect(hak(["RawatInap"], pasien("Intensif"), { pindah })?.sampai).toEqual(new Date("2027-01-01T20:00:00Z"));
  });

  it("akses darurat sampai waktunya habis", () => {
    const sampai = new Date(KINI.getTime() + 60_000);
    expect(hak(["IGD"], pasien("Intensif"), { daruratSampai: sampai })).toEqual({ jalur: "darurat", tulis: true, sampai });
    expect(hak(["IGD"], pasien("Intensif"), { daruratSampai: KINI })).toBeNull();
  });
});

describe("yang hanya boleh membaca", () => {
  it("area tujuan selama permintaan pindahnya menunggu", () => {
    const pindah = [{ dariKelas: "Kelas_2", keKelas: "ICU", selesaiAt: null }];
    expect(hak(["Intensif"], pasien("RawatInap"), { pindah })).toEqual({ jalur: "penerima", tulis: false, sampai: null });
    expect(hak(["RawatInap"], pasien("Intensif", "IGD"), { pindah: [{ dariKelas: "ICU", keKelas: "Kelas_2", selesaiAt: null }] })?.jalur).toBe("penerima");
  });

  it("dokter yang instruksinya dicatat perawat, supaya bisa mengonfirmasinya", () => {
    const akses: Akses = { bebas: false, dalamUnit: false, menegakkan: true, dirawat: false, hak: hak(["RawatJalan"], pasien("Intensif"), { memberiInstruksi: true }) };
    expect(akses.hak).toEqual({ jalur: "pernah_merawat", tulis: false, sampai: null });
    expect(bolehAkses(akses, "tulis", ["pernah_merawat"])).toBe(true);
    expect(bolehAkses(akses, "tulis")).toBe(false);
  });

  it("area rawat inap yang melanjutkan kunjungan IGD-nya", () => {
    expect(hak(["Intensif"], pasien("IGD", "IGD"), { areaLanjutan: "Intensif" })?.jalur).toBe("penerima");
    expect(hak(["RawatInap"], pasien("IGD", "IGD"), { areaLanjutan: "Intensif" })).toBeNull();
  });

  it("rekam medis lama pasien yang sedang dirawat, dari unit yang sama saja", () => {
    expect(hak(["RawatInap"], pasien("Intensif"), { areaKunjunganLain: ["RawatInap"] })?.jalur).toBe("sedang_merawat");
    expect(hak(["RawatInap"], pasien("RawatJalan", "RawatJalan"), { areaKunjunganLain: ["RawatInap"] })).toBeNull();
  });
});

describe("keputusan akses", () => {
  const akses = (hakPetugas: HakAkses | null, patch: Partial<Akses> = {}): Akses =>
    ({ bebas: false, dalamUnit: true, menegakkan: true, dirawat: true, hak: hakPetugas, ...patch });
  const baca: HakAkses = { jalur: "penerima", tulis: false, sampai: null };

  it("tanpa hak ditolak hanya saat ditegakkan, atau saat di luar unitnya", () => {
    expect(bolehAkses(akses(null), "baca")).toBe(false);
    expect(bolehAkses(akses(null, { menegakkan: false }), "tulis")).toBe(true);
    expect(bolehAkses(akses(null, { menegakkan: false, dalamUnit: false }), "baca")).toBe(false);
  });

  it("hak baca tidak dipakai menulis, kecuali alamatnya mengizinkan jalur itu", () => {
    expect(bolehAkses(akses(baca), "baca")).toBe(true);
    expect(bolehAkses(akses(baca, { menegakkan: false, dalamUnit: false }), "tulis")).toBe(false);
    expect(bolehAkses(akses(baca), "tulis", ["penerima"])).toBe(true);
    expect(bolehAkses(akses(baca), "tulis", ["pernah_merawat"])).toBe(false);
  });

  it("hasilnya dicatat menurut jalur yang dipakai", () => {
    expect(hasilAkses(akses(null, { menegakkan: false }), "tulis")).toBe("luar_area");
    expect(hasilAkses(akses(baca, { menegakkan: false }), "tulis")).toBe("luar_area");
    expect(hasilAkses(akses(baca), "tulis", ["penerima"])).toBe("allowed");
    expect(hasilAkses(akses({ jalur: "susulan", tulis: true, sampai: KINI }), "baca")).toBe("allowed");
    expect(hasilAkses(akses({ jalur: "susulan", tulis: true, sampai: KINI }), "tulis")).toBe("susulan");
    expect(hasilAkses(akses({ jalur: "darurat", tulis: true, sampai: KINI }), "baca")).toBe("darurat");
    expect(hasilAkses(akses(null, { bebas: true }), "tulis")).toBe("allowed");
  });

  it("keadaan yang ditampilkan kepada petugas", () => {
    expect(keadaanAkses(akses(null, { bebas: true }))).toBe("penuh");
    expect(keadaanAkses(akses({ jalur: "rawat_bersama", tulis: true, sampai: null }))).toBe("penuh");
    expect(keadaanAkses(akses({ jalur: "darurat", tulis: true, sampai: KINI }))).toBe("darurat");
    expect(keadaanAkses(akses(baca))).toBe("baca");
    expect(keadaanAkses(akses(baca, { menegakkan: false }))).toBe("dicatat");
    expect(keadaanAkses(akses(baca, { menegakkan: false, dalamUnit: false }))).toBe("baca");
  });
});
