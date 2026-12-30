import { describe, expect, it } from "vitest";
import { kelasTagihan, tarifTerpakai, urutanTarif, type KunjunganBertarif, type TarifRuangan } from "./kunciTarif";

const kunjungan = (isi: Partial<KunjunganBertarif>): KunjunganBertarif => ({
  unit: "RawatInap", kelas: "VIP", kelasHak: null, penjaminTipe: "Umum", ...isi,
});
const ringkas = (k: Partial<KunjunganBertarif>, jenis: "tindakan" | "penunjang" = "penunjang") =>
  urutanTarif(kunjungan(k), jenis).map((t) => `${t.penjaminKode} ${t.jenisRuangan}`);
const tarif = (penjaminKode: string, jenisRuangan: string, harga: number): TarifRuangan => ({ penjaminKode, jenisRuangan, harga });

describe("kelas yang dipakai menagih", () => {
  it.each([
    ["kelas kamar", "VIP", null, "VIP"],
    ["hak kelas pasien titipan", "Kelas_1", "Kelas_3", "Kelas_3"],
    ["ruangan khusus, apa pun haknya", "ICU", "Kelas_3", "ICU"],
    ["kosong", null, null, null],
  ])("%s", (_nama, kelas, hak, hasil) => {
    expect(kelasTagihan(kelas, hak)).toBe(hasil);
  });
});

describe("urutan pencarian tarif", () => {
  it("rawat inap mengikuti kelas pasien", () => {
    expect(ringkas({})).toEqual(["UMUM RAWAT_INAP:VIP"]);
    expect(ringkas({ kelas: "Kelas_1", kelasHak: "Kelas_3" })).toEqual(["UMUM RAWAT_INAP:Kelas_3"]);
  });

  it("ruangan khusus memakai tarifnya sendiri lebih dulu", () => {
    expect(ringkas({ kelas: "ICU", kelasHak: "Kelas_2" })).toEqual(["UMUM ICU"]);
    expect(ringkas({ kelas: "HCU" })).toEqual(["UMUM HCU", "UMUM ICU"]);
    expect(ringkas({ kelas: "NICU", kelasHak: "Kelas_2" })).toEqual(["UMUM NICU", "UMUM ICU"]);
    expect(ringkas({ kelas: "Isolasi", kelasHak: "Kelas_2" })).toEqual(["UMUM Isolasi", "UMUM RAWAT_INAP:Kelas_2"]);
    expect(ringkas({ kelas: "Isolasi" })).toEqual(["UMUM Isolasi", "UMUM RAWAT_INAP:Kelas_3"]);
  });

  it("pasien BPJS memakai tarif BPJS, lalu tarif umum", () => {
    expect(ringkas({ kelas: "Kelas_2", penjaminTipe: "BPJS_PBI" })).toEqual([
      "BPJS RAWAT_INAP:KRIS", "BPJS RAWAT_INAP:Kelas_2", "UMUM RAWAT_INAP:Kelas_2",
    ]);
    expect(ringkas({ unit: "IGD", kelas: null, penjaminTipe: "BPJS_Non_PBI" })).toEqual(["BPJS IGD", "UMUM IGD"]);
    expect(ringkas({ unit: "IGD", kelas: null, penjaminTipe: "Asuransi" })).toEqual(["UMUM IGD"]);
  });

  it("rawat jalan meminjam tarif IGD hanya untuk lab dan radiologi", () => {
    expect(ringkas({ unit: "RawatJalan", kelas: null })).toEqual(["UMUM RAWAT_JALAN", "UMUM IGD"]);
    expect(ringkas({ unit: "RawatJalan", kelas: null }, "tindakan")).toEqual(["UMUM RAWAT_JALAN"]);
  });

  it("rawat inap tanpa kelas memakai tarif Kelas 3", () => {
    expect(ringkas({ kelas: null })).toEqual(["UMUM RAWAT_INAP:Kelas_3"]);
  });
});

describe("tarif yang terpakai", () => {
  const daftar = [tarif("UMUM", "RAWAT_INAP:Kelas_2", 200), tarif("UMUM", "IGD", 0), tarif("BPJS", "RAWAT_INAP:KRIS", 150)];

  it("mengambil yang pertama ditemukan menurut urutan", () => {
    const urutan = urutanTarif(kunjungan({ kelas: "Kelas_2", penjaminTipe: "BPJS_PBI" }), "penunjang");
    expect(tarifTerpakai(daftar, urutan)?.harga).toBe(150);
    expect(tarifTerpakai(daftar.slice(0, 2), urutan)?.harga).toBe(200);
  });

  it("tarif nol tetap tarif, dan yang tidak ada berarti belum bertarif", () => {
    expect(tarifTerpakai(daftar, urutanTarif(kunjungan({ unit: "IGD" }), "penunjang"))?.harga).toBe(0);
    expect(tarifTerpakai(daftar, urutanTarif(kunjungan({}), "penunjang"))).toBeNull();
  });
});
