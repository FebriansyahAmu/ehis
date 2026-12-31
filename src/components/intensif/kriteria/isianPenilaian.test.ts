import { describe, expect, it } from "vitest";
import { ACUAN_KRITERIA } from "@/lib/intensif/kriteria/acuan";
import type { DataPasien, Ukuran } from "@/lib/intensif/kriteria/batas";
import type { Kriteria } from "@/lib/intensif/kriteria/kriteria";
import { susunButir } from "@/lib/intensif/kriteria/penilaian";
import type { PenilaianIntensifDTO } from "@/lib/schemas/intensif/penilaian";
import { arahAwal, bedaDariData, butirIsian, hitungButir, ISIAN_KOSONG, periksaPenilaian, selamaDiSini, tandai } from "./isianPenilaian";

const KINI = new Date("2026-12-31T04:00:00Z");
const ukuran = (nilai: number, waktu = "2026-12-31T03:00:00Z"): Ukuran => ({ nilai, teks: String(nilai), waktu, asal: "Tanda vital" });
const kriteria = (id: string, batas: Kriteria["batas"]): Kriteria => ({ id, kelompok: "Umum", teks: id, sumber: "", batas });

const DAFTAR = [
  kriteria("napas", { parameter: "lajuNapas", banding: ">", nilai: 30 }),
  kriteria("nadi", { parameter: "nadi", banding: ">", nilai: 150 }),
  kriteria("dokter", null),
];
const DATA: DataPasien = { lajuNapas: ukuran(36), nadi: ukuran(90) };
const susun = (tanda: Record<string, boolean> = {}, data = DATA) => butirIsian(DAFTAR.map((k) => susunButir(k, data, KINI)), tanda);
const MASUK = { arah: "Masuk", jenis: "ICU", memenuhi: true, jawaban: null, mutasiId: null, dinilaiAt: "2026-12-31T02:00:00.000Z" } as PenilaianIntensifDTO;
const terpenuhi = (butir: ReturnType<typeof susun>) => butir.filter((b) => b.terpenuhi).map((b) => b.id);

describe("isian penilaian", () => {
  it("menandai usulan yang terpenuhi, dan perubahan petugas menang atas usulan", () => {
    expect(terpenuhi(susun())).toEqual(["napas"]);
    expect(terpenuhi(susun({ napas: false, dokter: true }))).toEqual(["dokter"]);
  });

  it("tidak menandai dari data yang lebih lama dari sehari", () => {
    const [napas] = susun({}, { lajuNapas: ukuran(36, "2026-12-29T03:00:00Z") });
    expect(napas).toMatchObject({ usulan: "lama", terpenuhi: false });
  });

  it("hanya menyimpan tanda yang berbeda dari usulan", () => {
    const [napas, , dokter] = susun();
    const lepas = tandai({}, napas, false);
    expect(lepas).toEqual({ napas: false });
    expect(tandai(lepas, napas, true)).toEqual({});
    expect(tandai({}, dokter, true)).toEqual({ dokter: true });
  });

  it("menandai butir yang berbeda dari data pasien", () => {
    const [napas, nadi, dokter] = susun({ napas: false, nadi: true, dokter: true });
    expect([napas, nadi, dokter].map(bedaDariData)).toEqual([true, true, false]);
  });

  it("menahan simpan sampai keputusan, prioritas, alasan, dan dokter lengkap", () => {
    const periksa = (perubahan: object, perluDokter = false) => Object.keys(periksaPenilaian("Masuk", susun(), { ...ISIAN_KOSONG, ...perubahan }, perluDokter));
    expect(periksa({}, true)).toEqual(["memenuhi", "dokterPegawaiId"]);
    expect(periksa({ memenuhi: true })).toEqual(["prioritas"]);
    expect(periksa({ memenuhi: true, prioritas: 1 })).toEqual([]);
    expect(periksa({ memenuhi: false, alasan: "  " })).toEqual(["alasan"]);
    expect(periksaPenilaian("Keluar", susun(), { ...ISIAN_KOSONG, memenuhi: true }, false)).toHaveProperty("alasan");
    expect(hitungButir(susun())).toEqual({ jumlah: 3, terpenuhi: 1 });
  });

  it("membuka kriteria keluar sesudah pasien dinyatakan memerlukan ruangan", () => {
    expect(arahAwal("k", [])).toBe("Masuk");
    expect(arahAwal("k", [MASUK])).toBe("Keluar");
    expect(arahAwal("k", [{ ...MASUK, memenuhi: false }, MASUK])).toBe("Masuk");
    expect(arahAwal("k", [{ ...MASUK, memenuhi: null, jawaban: "Terima", darurat: true }])).toBe("Masuk");
  });

  it("tidak memakai penilaian dari ruangan lain atau perawatan intensif sebelumnya", () => {
    const tempat = (jenis: "ICU" | "HCU", masukAt: string) => ({ nama: jenis, jenis, masukAt, mutasiId: "m1" });
    const diterima: PenilaianIntensifDTO = { ...MASUK, jawaban: "Terima", mutasiId: "m1" };
    expect(selamaDiSini([MASUK], tempat("ICU", "2026-12-30T00:00:00.000Z"))).toEqual([MASUK]);
    expect(selamaDiSini([MASUK], tempat("HCU", "2026-12-30T00:00:00.000Z"))).toEqual([]);
    expect(selamaDiSini([MASUK], tempat("ICU", "2026-12-31T03:00:00.000Z"))).toEqual([]);
    expect(selamaDiSini([diterima], tempat("ICU", "2026-12-31T03:00:00.000Z"))).toEqual([diterima]);
    expect(selamaDiSini([MASUK], null)).toEqual([]);
  });

  it("memakai kode kriteria yang unik di tiap daftar acuan", () => {
    Object.values(ACUAN_KRITERIA).flatMap(({ masuk, keluar }) => [masuk, keluar]).forEach((daftar) => {
      expect(new Set(daftar.map(({ id }) => id)).size).toBe(daftar.length);
    });
  });
});
