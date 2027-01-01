import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({}));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({}));
vi.mock("@/lib/dal/observationDal", () => ({}));
vi.mock("@/lib/dal/master/rsProfilDal", () => ({}));

import { ATURAN_BAWAAN } from "@/lib/shift/jamShift";
import { parseClientDateTime } from "@/lib/time/rsTime";
import { makeLembarPantauService } from "./lembarPantauService";

const jam = (teks: string) => parseClientDateTime(teks)!;
const KINI = jam("2027-01-03T05:30");
const MASUK_ICU = jam("2027-01-01T20:00");

const KUNJUNGAN = {
  id: "ri", dilayaniAt: jam("2027-01-01T10:00"), waktuKunjungan: jam("2027-01-01T09:00"), kelas: "HCU", ruanganId: "hcu",
  mutasi: [{ id: "m", selesaiAt: MASUK_ICU, dariKelas: "Kelas_2", keKelas: "HCU" }], pasien: { tanggalLahir: new Date("1970-05-01T00:00:00.000Z") },
};

function layanan({ jenis = "HCU", terakhir = [] as Date[] } = {}) {
  const rentang = vi.fn(async () => []);
  const observasi = {
    rentang, pengukuranTerbaru: async () => [], pantauTerakhir: async () => null,
    terakhirDiukur: async () => terakhir.map((waktu) => ({ kunjunganId: "ri", waktu })),
  };
  const dal = { kunjungan: async () => KUNJUNGAN, ruangan: async () => ({ id: "hcu", nama: "HCU", locationType: jenis }) };
  const { lembar } = makeLembarPantauService({ dal: dal as never, rawat: { listAsalIgd: async () => [] }, observasi: observasi as never, aturanShift: async () => ATURAN_BAWAAN });
  return { rentang, muat: (tanggal?: string) => lembar("ri", { tanggal }, KINI) };
}

describe("lembar pantau", () => {
  it("sebelum shift Pagi masih memakai lembar kemarin", async () => {
    const { rentang, muat } = layanan();
    expect(await muat()).toMatchObject({ tanggal: "2027-01-02", hariIni: "2027-01-02", tanggalAwal: "2027-01-01", masukAt: MASUK_ICU.toISOString() });
    expect(rentang).toHaveBeenCalledWith(["ri"], jam("2027-01-02T07:00"), jam("2027-01-03T07:00"));
  });

  it("tanggal di luar masa rawat dijepit", async () => {
    const { muat } = layanan();
    expect((await muat("2026-11-01")).tanggal).toBe("2027-01-01");
    expect((await muat("2027-02-01")).tanggal).toBe("2027-01-02");
  });

  it("jadwal berikutnya mengikuti jeda ruangannya", async () => {
    const { jadwal } = await layanan({ terakhir: [jam("2027-01-03T02:00"), jam("2027-01-03T04:15")] }).muat();
    expect(jadwal).toEqual({ jedaMenit: 120, jatuhTempoAt: jam("2027-01-03T06:15").toISOString() });
  });

  it("pasien yang sudah di bangsal tidak berjadwal", async () => {
    expect(await layanan({ jenis: "Kelas_2" }).muat()).toMatchObject({ masukAt: null, jadwal: null });
  });
});
