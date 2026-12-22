import { describe, expect, it } from "vitest";
import {
  bacaAlergen, daftarTanya, hitungEgfr, nilaiSkrining, peringatanZat, saranPencegahan, syaratKeputusan, tingkatTertinggi, usiaTahun,
  type IsianSkrining, type ReaksiRingkas,
} from "./aturanKontras";
import { nilaiGejala, zatPengganti } from "./katalogKontras";

const isian = (o: Partial<IsianSkrining> = {}): IsianSkrining => ({
  golongan: "Iodium", riwayatReaksi: "tidak", asma: "tidak", penyekatBeta: "tidak", ginjal: "tidak", metformin: "tidak",
  tiroid: "tidak", hamil: null, kreatinin: null, kreatininTanggal: null, kreatininSumber: null, ...o,
});
const reaksi = (o: Partial<ReaksiRingkas> = {}): ReaksiRingkas => ({
  golongan: "Iodium", zat: "iohexol", jenis: "Hipersensitivitas", derajat: "Ringan", awitan: "segera", bahayaKulit: false, ...o,
});
const nilai = (s: IsianSkrining, r: ReaksiRingkas[] = [], egfr: number | null = 90, label: string[] = []) =>
  nilaiSkrining(s, { reaksi: r, egfr, labelBelumRinci: label });

describe("gejala & zat", () => {
  it("gejala terberat menentukan derajat; satu gejala alergi cukup jadi reaksi alergi", () => {
    expect(nilaiGejala(["biduran-terbatas", "bengkak-sesak"])).toEqual({ jenis: "Hipersensitivitas", derajat: "Berat", bahayaKulit: false });
    expect(nilaiGejala(["mual", "hangat"])).toEqual({ jenis: "Fisiologis", derajat: "Ringan", bahayaKulit: false });
    expect(nilaiGejala(["mukosa"])?.bahayaKulit).toBe(true);
    expect(nilaiGejala([])).toBe(null);
  });
  it("zat pengganti mengikuti kelompok reaksi silang", () => {
    const nama = (p: (string | null)[]) => zatPengganti("Iodium", p).map((z) => z.kode);
    expect(nama(["iohexol"])).toEqual(["iopamidol", "iobitridol"]);
    expect(nama(["iopromide"])).toEqual(["iopamidol"]);
    expect(nama([null])).toEqual(["iopamidol", "iobitridol"]);
    expect(nama(["iohexol", "iopamidol"])).toEqual(["iobitridol"]);
    expect(zatPengganti("Gadolinium", [null])).toEqual([]);
  });
});

describe("skrining", () => {
  it("tanpa faktor risiko → tanpa rekomendasi", () => {
    expect(nilai(isian())).toEqual([]);
    expect(tingkatTertinggi([])).toBe("info");
  });
  it("derajat reaksi menentukan tingkat", () => {
    expect(tingkatTertinggi(nilai(isian(), [reaksi()]))).toBe("siap");
    expect(tingkatTertinggi(nilai(isian(), [reaksi({ derajat: "Sedang" })]))).toBe("dokter");
    expect(tingkatTertinggi(nilai(isian(), [reaksi({ derajat: "TidakDiketahui" })]))).toBe("dokter");
    expect(tingkatTertinggi(nilai(isian(), [reaksi({ derajat: "Berat" })]))).toBe("dokter");
    expect(tingkatTertinggi(nilai(isian(), [reaksi({ derajat: "Berat", bahayaKulit: true, awitan: "lambat" })]))).toBe("larang");
  });
  it("golongan lain dan reaksi fisiologis tidak menambah tindakan", () => {
    const r = nilai(isian(), [reaksi({ golongan: "Gadolinium", zat: null, derajat: "Berat" }), reaksi({ jenis: "Fisiologis" })]);
    expect(tingkatTertinggi(r)).toBe("info");
    expect(saranPencegahan(r)).toEqual([]);
  });
  it("mengaku pernah bereaksi tanpa rincian → dokter; label rekam medis yang dibantah pasien → turun", () => {
    expect(nilai(isian({ riwayatReaksi: "ya" }))[0].k).toBe("belum-rinci");
    expect(nilai(isian({ riwayatReaksi: "tidakTahu" }), [], 90, ["Yodium"])[0].tingkat).toBe("dokter");
    expect(nilai(isian(), [], 90, ["Yodium"])[0].tingkat).toBe("siap");
  });
  it("ginjal: hidrasi & jeda metformin hanya di bawah 30 dan bukan dialisis", () => {
    expect(saranPencegahan(nilai(isian({ metformin: "ya" }), [], 25))).toEqual(["hidrasi", "jedaMetformin"]);
    expect(saranPencegahan(nilai(isian({ metformin: "ya" }), [], 38))).toEqual([]);
    expect(saranPencegahan(nilai(isian({ ginjal: "dialisis", metformin: "ya" }), [], 8))).toEqual([]);
    expect(nilai(isian({ ginjal: "pgk" }), [], null)[0]).toMatchObject({ k: "kreatinin", tingkat: "dokter" });
  });
  it("pertanyaan mengikuti golongan dan pasien", () => {
    const k = (g: "Iodium" | "Gadolinium" | "Oral", p: { gender: "L" | "P"; usia: number }) => daftarTanya(g, p).map((x) => x.k);
    expect(k("Oral", { gender: "L", usia: 40 })).toEqual(["riwayatReaksi"]);
    expect(k("Gadolinium", { gender: "P", usia: 30 })).toEqual(["riwayatReaksi", "asma", "penyekatBeta", "ginjal", "hamil"]);
    expect(k("Iodium", { gender: "P", usia: 70 })).toContain("metformin");
    expect(k("Iodium", { gender: "P", usia: 70 })).not.toContain("hamil");
  });
});

describe("keputusan, zat, dan ginjal", () => {
  it("syarat dokter & alasan", () => {
    expect(syaratKeputusan("siap", "lanjut")).toEqual({ dokter: false, alasan: false });
    expect(syaratKeputusan("dokter", "lanjut")).toEqual({ dokter: true, alasan: false });
    expect(syaratKeputusan("larang", "lanjut")).toEqual({ dokter: true, alasan: true });
    expect(syaratKeputusan("larang", "tanpaKontras")).toEqual({ dokter: false, alasan: false });
  });
  it("peringatan zat", () => {
    expect(peringatanZat("iohexol", [reaksi()], false)?.wajibAlasan).toBe(true);
    expect(peringatanZat("iodixanol", [reaksi()], false)?.wajibAlasan).toBe(false);
    expect(peringatanZat("iopamidol", [reaksi()], false)).toBe(null);
    expect(peringatanZat("gadodiamid", [], true)?.wajibAlasan).toBe(true);
    expect(peringatanZat("gadobutrol", [], true)).toBe(null);
  });
  it("eGFR CKD-EPI 2021 dewasa", () => {
    expect(hitungEgfr(1, 50, "L")).toBe(92);
    expect(hitungEgfr(1, 50, "P")).toBe(69);
    expect(hitungEgfr(1, 10, "L")).toBe(null);
    expect(usiaTahun("2000-12-23T00:00:00.000Z", new Date(2026, 11, 22))).toBe(25);
  });
  it("alergen rekam medis", () => {
    expect(bacaAlergen("Omnipaque 350")).toEqual({ kontras: true, golongan: "Iodium", zat: "iohexol" });
    expect(bacaAlergen("Alergi yodium")).toEqual({ kontras: true, golongan: "Iodium", zat: null });
    expect(bacaAlergen("Povidone iodine").kontras).toBe(false);
    expect(bacaAlergen("Udang").kontras).toBe(false);
  });
});
