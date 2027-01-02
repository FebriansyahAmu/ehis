import { describe, expect, it } from "vitest";
import { periksaRencana } from "./periksa";
import { galatRentang, luarSasaran, TANPA_SASARAN, tulisRentang, ukuranDitampilkan, type Sasaran } from "./sasaran";

const sasaran = (isi: Partial<Sasaran>): Sasaran => ({ ...TANPA_SASARAN, ...isi });

describe("di luar sasaran", () => {
  it.each([
    ["map", 64, { min: 65, maks: null }, "kritis", "Di bawah sasaran 65"],
    ["map", 95, { min: 65, maks: 90 }, "waspada", "Di atas sasaran 90"],
    ["rass", -4, { min: -2, maks: 0 }, "waspada", "Lebih dalam dari sasaran −2 sampai 0"],
    ["rass", 2, { min: 0, maks: 0 }, "waspada", "Lebih gelisah dari sasaran 0"],
    ["spo2", 91, { min: 92, maks: 96 }, "waspada", "Di bawah sasaran 92"],
    ["spo2", 89, { min: 92, maks: null }, "kritis", "Di bawah sasaran 92"],
    ["spo2", 97, { min: 91, maks: 95 }, "waspada", "Di atas sasaran 95"],
    ["tidal", 8.1, { min: null, maks: 8 }, "waspada", "Di atas sasaran 8"],
    ["tidal", 3.9, { min: 4, maks: 8 }, "waspada", "Di bawah sasaran 4"],
    ["dorong", 16, { min: null, maks: 15 }, "waspada", "Di atas sasaran 15"],
  ] as const)("%s %d ditandai", (ukuran, nilai, rentang, tingkat, ket) => {
    expect(luarSasaran(ukuran, nilai, sasaran({ [ukuran]: rentang }))).toEqual({ tingkat, ket });
  });

  it("yang sesuai, yang tidak terukur, dan yang belum bersasaran tidak ditandai", () => {
    expect(luarSasaran("map", 65, sasaran({ map: { min: 65, maks: null } }))).toBeNull();
    expect(luarSasaran("spo2", 100, sasaran({ spo2: { min: 94, maks: 98 } }))).toBeNull();
    expect(luarSasaran("spo2", null, sasaran({ spo2: { min: 94, maks: 98 } }))).toBeNull();
    expect(luarSasaran("map", 40, TANPA_SASARAN)).toBeNull();
    expect(luarSasaran("map", 40, undefined)).toBeNull();
  });

  it("rentang ditulis menurut batas yang ada", () => {
    expect(tulisRentang("map", { min: 65, maks: null })).toBe("minimal 65");
    expect(tulisRentang("rass", { min: -2, maks: 1 })).toBe("−2 sampai +1");
    expect(tulisRentang("dorong", { min: null, maks: 15 })).toBe("maksimal 15");
  });

  it("sasaran ventilator hanya ditanyakan selama ventilatornya berjalan, dan yang sudah ditetapkan tetap tampil", () => {
    expect(ukuranDitampilkan(TANPA_SASARAN, { dewasa: true, berventilator: true })).toEqual(["map", "spo2", "rass", "tidal", "dorong"]);
    expect(ukuranDitampilkan(TANPA_SASARAN, { dewasa: false, berventilator: true })).toEqual(["map", "spo2", "dorong"]);
    expect(ukuranDitampilkan(sasaran({ tidal: { min: null, maks: 8 } }), { dewasa: true, berventilator: false })).toEqual(["map", "spo2", "rass", "tidal"]);
  });

  it("tekanan dorong hanya memakai batas atas", () => {
    expect(galatRentang("dorong", { min: null, maks: 15 })).toBeNull();
    expect(galatRentang("dorong", { min: 10, maks: 15 })).toContain("hanya memakai batas atas");
    expect(galatRentang("tidal", { min: 8, maks: 6 })).toBe("Batas atasnya harus lebih tinggi");
  });
});

describe("memeriksa rencana dokter", () => {
  const periksa = (isi: Partial<Sasaran>, jedaMenit: number | null = null, konteks = { beroksigen: false, adaRencana: false }) =>
    periksaRencana({ jedaMenit, sasaran: sasaran(isi) }, konteks);

  it("rencana pertama tidak boleh kosong, penggantinya boleh", () => {
    expect(periksa({})).toHaveProperty("jedaMenit");
    expect(periksa({}, null, { beroksigen: false, adaRencana: true })).toEqual({});
    expect(periksa({}, 120)).toEqual({});
  });

  it("menolak rentang yang terbalik atau di luar batas", () => {
    const galat = periksa({ map: { min: 90, maks: 65 }, rass: { min: 0, maks: -2 }, spo2: { min: 40, maks: null } });
    expect(Object.keys(galat)).toEqual(["map", "spo2", "rass"]);
  });

  it("sasaran SpO2 tidak diisi dua kali", () => {
    const spo2 = { min: 92, maks: 96 };
    expect(periksa({ spo2 })).toEqual({});
    expect(periksa({ spo2 }, null, { beroksigen: true, adaRencana: false })).toHaveProperty("spo2");
  });
});
