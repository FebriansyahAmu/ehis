import { describe, expect, it } from "vitest";
import type { ParameterPantau } from "@/lib/schemas/farmasi/klinis";
import { hasilTerakhir, nilaiSama, sebutAsal, spesimenBukanDarah, type HasilPasien, type VitalPasien } from "./hasilTerakhir";

const pantau = (nama: string, satuan: string): ParameterPantau => ({ id: "p1", nama, satuan, bawah: null, atas: null, frekuensi: "Harian" });
const lab = (nama: string, satuan: string, nilai: string, waktu = "2026-12-26T01:00:00.000Z", spesimen: string | null = null): HasilPasien =>
  ({ asal: "Lab", nama, satuan, nilai, waktu, spesimen });
const VITAL: VitalPasien = { tdSistolik: 120, tdDiastolik: 80, nadi: 88, respirasi: 20, suhu: 36.5, spo2: 98, waktu: "2026-12-26T02:00:00.000Z" };
const cari = (parameter: ParameterPantau, daftar: HasilPasien[], vital: VitalPasien | null = null) => hasilTerakhir([parameter], { lab: daftar, vital })[0];

describe("hasilTerakhir dari Lab", () => {
  it("kalium mEq/L sama dengan mmol/L", () => {
    expect(cari(pantau("Kalium", "mmol/L"), [lab("Kalium (K)", "mEq/L", "5.8")])).toMatchObject({ nilai: "5.8", satuanSama: true });
  });

  it("satuan lain ditampilkan tetapi tidak bisa langsung dipakai", () => {
    expect(cari(pantau("Kreatinin", "mg/dL"), [lab("Kreatinin", "µmol/L", "186")])).toMatchObject({ satuanSama: false });
    expect(cari(pantau("Magnesium", "mmol/L"), [lab("Magnesium", "mEq/L", "2")])).toMatchObject({ satuanSama: false });
  });

  it("hasil terbaru yang tidak terbaca tidak diganti hasil lama", () => {
    const daftar = [lab("Kreatinin", "mg/dL", "1.2", "2026-12-20T01:00:00.000Z"), lab("Kreatinin", "mg/dL", "Hemolisis", "2026-12-26T01:00:00.000Z")];
    expect(cari(pantau("Kreatinin", "mg/dL"), daftar)?.nilai).toBe("Hemolisis");
  });

  it("glukosa darah memakai puasa atau sewaktu, bukan urine", () => {
    const daftar = [lab("Glukosa Sewaktu", "mg/dL", "210"), lab("Glukosa", "", "Negatif", "2026-12-26T05:00:00.000Z")];
    expect(cari(pantau("Glukosa darah", "mg/dL"), daftar)).toMatchObject({ nama: "Glukosa Sewaktu", nilai: "210" });
    expect(cari(pantau("Glukosa puasa", "mg/dL"), daftar)).toBeUndefined();
  });

  it("hasil feses atau urine tidak menggeser hasil darah dengan nama yang sama", () => {
    const daftar = [lab("Leukosit", "10³/µL", "2.1"), lab("Leukosit", "/LPB", "1", "2026-12-26T05:00:00.000Z", spesimenBukanDarah("Feses Feses sewaktu"))];
    expect(cari(pantau("Leukosit", "10³/µL"), daftar)).toMatchObject({ nilai: "2.1", satuanSama: true });
    expect(cari(pantau("Leukosit feses", "/LPB"), daftar)).toMatchObject({ nilai: "1" });
    expect(cari(pantau("Leukosit", "10³/µL"), daftar)).not.toHaveProperty("spesimen");
    expect(spesimenBukanDarah("Kimia Klinik Serum")).toBeNull();
  });

  it("isi kurung ikut dibaca, kecuali singkatan nama yang sama", () => {
    const serum = [lab("Kreatinin", "mg/dL", "1.1")];
    expect(cari(pantau("Kreatinin (urin)", "mg/dL"), serum)).toBeUndefined();
    expect(cari(pantau("Kalsium (ion)", "mmol/L"), [lab("Kalsium", "mmol/L", "2.3")])).toBeUndefined();
    expect(cari(pantau("Hb", "g/dL"), [lab("Hemoglobin (Hb)", "g/dL", "9.8")])?.nilai).toBe("9.8");
    expect(cari(pantau("SGPT", "U/L"), [lab("ALT (SGPT)", "U/L", "61")])?.nilai).toBe("61");
  });

  it.each(["Klirens Kreatinin", "Kreatinin Urin", "Rasio Albumin Kreatinin"])("%s bukan kreatinin darah", (nama) => {
    expect(cari(pantau("Kreatinin", "mg/dL"), [lab(nama, "mg/dL", "40")])).toBeUndefined();
  });

  it("kadar obat, INR, dan trombosit cocok walau tulisannya berbeda", () => {
    expect(cari(pantau("Kadar vankomisin", "mcg/mL"), [lab("Vancomycin", "µg/mL", "18")])?.satuanSama).toBe(true);
    expect(cari(pantau("INR", ""), [lab("INR", "INR", "2.4")])?.satuanSama).toBe(true);
    expect(cari(pantau("Trombosit", "10^3/uL"), [lab("Trombosit", "10³/µL", "150")])?.satuanSama).toBe(true);
  });
});

describe("hasilTerakhir dari tanda vital", () => {
  it.each([
    ["Nadi", "x/menit", "88"],
    ["Denyut jantung", "bpm", "88"],
    ["Tekanan darah sistolik", "mmHg", "120"],
    ["MAP", "mmHg", "93"],
    ["Laju napas", "kali/menit", "20"],
    ["Suhu tubuh", "°C", "36.5"],
  ])("%s", (nama, satuan, nilai) => {
    expect(cari(pantau(nama, satuan), [], VITAL)).toMatchObject({ asal: "Tanda vital", nilai, satuanSama: true });
  });

  it("nama yang hanya sebagian sama tidak diisi tanda vital", () => {
    expect(cari(pantau("Saturasi transferin", "%"), [], VITAL)).toBeUndefined();
    expect(cari(pantau("Denyut jantung janin", "x/menit"), [], VITAL)).toBeUndefined();
    expect(cari(pantau("Saturasi oksigen (SpO2)", "%"), [], VITAL)?.nilai).toBe("98");
  });

  it("parameter yang tidak diukur di tanda vital dibiarkan", () => {
    expect(cari(pantau("Skor RASS", ""), [], VITAL)).toBeUndefined();
    expect(cari(pantau("Nadi", "x/menit"), [], null)).toBeUndefined();
  });
});

describe("asal nilai", () => {
  it("koma dan titik desimal dianggap sama", () => {
    expect(nilaiSama("2,1", "2.10")).toBe(true);
    expect(nilaiSama("1,2", "2.1")).toBe(false);
  });

  it("hanya nilai yang sama dengan hasil pasien yang diberi asal", () => {
    const hasil = hasilTerakhir([pantau("Kreatinin", "mg/dL")], { lab: [lab("Kreatinin", "mg/dL", "2.1")], vital: null });
    const SESUDAH = new Date("2026-12-26T03:00:00.000Z");
    expect(sebutAsal([{ parameter: "p1", nilai: "2,1" }], hasil, SESUDAH)).toEqual([{ parameter: "p1", nilai: "2,1", asal: "Lab", diperiksa: "2026-12-26T01:00:00.000Z" }]);
    expect(sebutAsal([{ parameter: "p1", nilai: "1,2" }], hasil, SESUDAH)).toEqual([{ parameter: "p1", nilai: "1,2" }]);
  });

  it("hasil yang lebih baru dari waktu pencatatan bukan asalnya", () => {
    const hasil = hasilTerakhir([pantau("Kalium", "mmol/L")], { lab: [lab("Kalium (K)", "mEq/L", "4.1", "2026-12-26T06:00:40.000Z")], vital: null });
    expect(sebutAsal([{ parameter: "p1", nilai: "4.1" }], hasil, new Date("2026-12-26T00:00:00.000Z"))).toEqual([{ parameter: "p1", nilai: "4.1" }]);
    expect(sebutAsal([{ parameter: "p1", nilai: "4.1" }], hasil, new Date("2026-12-26T06:00:00.000Z"))).toMatchObject([{ asal: "Lab" }]);
  });
});
