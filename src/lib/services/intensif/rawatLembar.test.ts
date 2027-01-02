import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/bedAllocationDal", () => ({}));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({}));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({}));
vi.mock("@/lib/dal/master/rsProfilDal", () => ({}));

import { ATURAN_BAWAAN } from "@/lib/shift/jamShift";
import { parseClientDateTime } from "@/lib/time/rsTime";
import { muatRawatLembar } from "./rawatLembar";

const jam = (teks: string) => parseClientDateTime(teks)!;
const KINI = jam("2027-01-05T09:00");

const pindah = (waktu: string, [dariKelas, dariRuanganNama]: string[], [keKelas, keRuanganNama]: string[]) => ({
  id: waktu, selesaiAt: jam(waktu), dariKelas, keKelas, dariRuanganNama, keRuanganNama,
});

const ranap = (isi: object) => ({
  id: "ri", unit: "RawatInap", status: "InService", disposisi: null, dilayaniAt: jam("2027-01-02T10:00"), waktuKunjungan: jam("2027-01-02T10:00"),
  selesaiAt: null, kelas: "ICU", ruanganId: "r", mutasi: [], pasien: {}, ...isi,
});

const muat = (kunjungan: object, ruangan: object, asalIgd: object[] = []) =>
  muatRawatLembar("ri", KINI, {
    dal: { kunjungan: async () => kunjungan, ruangan: async () => ruangan } as never,
    rawat: { listAsalIgd: async () => asalIgd } as never,
    aturanShift: async () => ATURAN_BAWAAN,
  });

const ICU = { id: "r", nama: "ICU Lantai 2", locationType: "ICU" };
const MELATI = { id: "r", nama: "Melati", locationType: "Kelas_2" };

describe("ruangan pada lembar pantau", () => {
  it("pasien yang masih di ICU memakai ruangannya sekarang", async () => {
    const rawat = await muat(ranap({}), ICU);
    expect(rawat.ruanganLembar("2027-01-04")).toBe("ICU Lantai 2");
    expect(rawat.ruanganLembar("2027-01-01")).toBeNull();
  });

  it("sesudah pindah ke bangsal, lembarnya tetap menyebut ruangan intensif tempat pasien diukur", async () => {
    const mutasi = [pindah("2027-01-03T12:00", ["ICU", "ICU Lantai 2"], ["HCU", "HCU Barat"]), pindah("2027-01-04T11:00", ["HCU", "HCU Barat"], ["Kelas_2", "Melati"])];
    const rawat = await muat(ranap({ kelas: "Kelas_2", mutasi }), MELATI);
    expect(rawat.jenis).toBeNull();
    expect(rawat.tanggalAkhir).toBe("2027-01-04");
    expect(["2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05"].map(rawat.ruanganLembar)).toEqual(["ICU Lantai 2", "HCU Barat", "HCU Barat", null]);
  });

  it("jam di ICU sebelum rawat inap didaftarkan memakai ruangan dari kunjungan IGD", async () => {
    const igd = {
      id: "igd", dilayaniAt: jam("2027-01-01T20:00"), waktuKunjungan: jam("2027-01-01T20:00"), akhirRawat: jam("2027-01-02T10:00"), ventilasi: [],
      mutasi: [pindah("2027-01-02T01:00", ["IGD", "IGD"], ["ICU", "ICU Lantai 2"])],
    };
    const rawat = await muat(ranap({ mutasi: [pindah("2027-01-02T12:00", ["ICU", "ICU Lantai 2"], ["ICU", "ICU Lantai 3"])] }), { ...ICU, nama: "ICU Lantai 3" }, [{ ranapId: "ri", igd }]);
    expect(rawat.kunjunganIds).toEqual(["ri", "igd"]);
    expect(rawat.ruanganLembar("2027-01-01")).toBe("ICU Lantai 2");
    expect(rawat.ruanganLembar("2027-01-02")).toBe("ICU Lantai 3");
  });
});
