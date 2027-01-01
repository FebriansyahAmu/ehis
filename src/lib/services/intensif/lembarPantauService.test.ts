import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({}));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({}));
vi.mock("@/lib/dal/observationDal", () => ({}));
vi.mock("@/lib/dal/master/rsProfilDal", () => ({}));
vi.mock("@/lib/dal/intensif/rencanaPantauDal", () => ({}));
vi.mock("@/lib/dal/ventilasi/ventilasiDal", () => ({}));
vi.mock("./cairan/muatCairan", () => ({ muatCairan: {} }));
vi.mock("./rencanaPantau/rencanaPantauService", () => ({ rencanaPantauService: {} }));

import { ATURAN_BAWAAN } from "@/lib/shift/jamShift";
import { parseClientDateTime } from "@/lib/time/rsTime";
import { makeLembarPantauService } from "./lembarPantauService";

const jam = (teks: string) => parseClientDateTime(teks)!;
const KINI = jam("2027-01-03T05:30");
const MASUK_ICU = jam("2027-01-01T20:00");

const KUNJUNGAN = {
  id: "ri", dilayaniAt: jam("2027-01-01T10:00"), waktuKunjungan: jam("2027-01-01T09:00"), selesaiAt: null, kelas: "HCU", ruanganId: "hcu",
  mutasi: [{ id: "m", selesaiAt: MASUK_ICU, dariKelas: "Kelas_2", keKelas: "HCU" }], pasien: { tanggalLahir: new Date("1970-05-01T00:00:00.000Z"), gender: "L" },
};
const SETELAN = { ventMode: "AC_Volume", ventTidal: 420, ventLaju: 16, ventTekanan: null, ventPeep: 8, ventPuncak: 24, ventPlato: 18 };

const rencana = (isi: object) => ({
  id: "r1", kunjunganId: "ri", aksi: "Tetapkan", menggantikanId: null, jedaMenit: null, jedaPerawatMenit: null, mapMin: null, mapMaks: null, rassMin: null, rassMaks: null,
  spo2Min: null, spo2Maks: null, catatan: null, alasan: null, ruanganNama: "HCU", dokter: "dr. Budi", dokterPegawaiId: "d", petugas: "dr. Budi", createdAt: jam("2027-01-02T09:00"), ...isi,
});
const observasi = (pukul: string, isi: object) => ({
  id: pukul, kunjunganId: "ri", waktuObservasi: jam(`2027-01-02T${pukul}`), createdAt: jam(`2027-01-02T${pukul}`), perawat: "Ns. Ani", tidakDinilai: {}, pantau: null, ditarikAt: null, ...isi,
});

function layanan({ jenis = "HCU", terakhir = [] as Date[], baris = [] as object[], rencanaTercatat = [] as object[], oksigen = [] as object[], ventilasi = [] as object[], dokter = null as object | null } = {}) {
  const rentang = vi.fn(async () => baris);
  const observasiDal = {
    rentang, pengukuranTerbaru: async () => [], pantauTerakhir: async () => null,
    terakhirDiukur: async () => terakhir.map((waktu) => ({ kunjunganId: "ri", waktu })),
    penilaianSejak: async () => [],
    ventilatorTerakhir: vi.fn(async () => ({ waktuObservasi: jam("2027-01-03T04:00"), pantau: SETELAN })),
  };
  const cairan = vi.fn(async () => ({ hari: {} }));
  const dal = { kunjungan: async () => KUNJUNGAN, ruangan: async () => ({ id: "hcu", nama: "HCU", locationType: jenis }) };
  const { lembar } = makeLembarPantauService({
    dal: dal as never, rawat: { listAsalIgd: async () => [] }, observasi: observasiDal as never, ventilasi: { list: async () => ventilasi } as never, cairan: cairan as never, aturanShift: async () => ATURAN_BAWAAN,
    rencanaDal: { listRencana: async () => rencanaTercatat, listOksigen: async () => oksigen } as never,
    hakRencana: async () => ({ dokterSendiri: dokter as never, bisaMempercepat: true }),
  });
  return { rentang, cairan, observasiDal, muat: (tanggal?: string) => lembar("ri", { tanggal }, {} as never, KINI) };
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
    expect(jadwal).toEqual({ jedaMenit: 120, asal: "Ruangan", jatuhTempoAt: jam("2027-01-03T06:15").toISOString() });
  });

  it("pasien yang sudah di bangsal tidak berjadwal", async () => {
    expect(await layanan({ jenis: "Kelas_2" }).muat()).toMatchObject({ masukAt: null, jadwal: null, rencana: null, penilaian: [] });
  });

  it("cairannya memakai masa rawat dan rentang lembar yang sama", async () => {
    const { cairan, muat } = layanan({ dokter: { pegawaiId: "d", nama: "dr. Budi" } });
    expect((await muat("2027-01-02")).cairan).toMatchObject({ bolehTarget: true });
    expect(cairan).toHaveBeenCalledWith(
      { kunjunganId: "ri", kunjunganIds: ["ri"], mulaiAt: KUNJUNGAN.dilayaniAt, selesaiAt: null, aturan: ATURAN_BAWAAN },
      { tanggal: "2027-01-02", rentang: { mulaiAt: jam("2027-01-02T07:00"), akhirAt: jam("2027-01-03T07:00") }, kini: KINI, tandaiKurang: true },
    );
    expect((await layanan().muat()).cairan).toMatchObject({ bolehTarget: false });
  });

  it("setelan ventilator terakhir hanya dari ventilator yang sedang berjalan", async () => {
    const mulaiAt = jam("2027-01-02T20:00");
    const berjalan = layanan({ ventilasi: [{ mulaiAt, selesaiAt: null }] });
    expect((await berjalan.muat()).ventilator).toEqual({
      episode: [{ mulaiAt: mulaiAt.toISOString(), selesaiAt: null }],
      setelanTerakhir: { waktu: jam("2027-01-03T04:00").toISOString(), setelan: { mode: "AC_Volume", ventLaju: 16, ventTekanan: null, ventPeep: 8 } },
    });
    expect(berjalan.observasiDal.ventilatorTerakhir).toHaveBeenCalledWith(["ri"], mulaiAt);
    const selesai = layanan({ ventilasi: [{ mulaiAt, selesaiAt: jam("2027-01-03T01:00") }] });
    expect((await selesai.muat()).ventilator.setelanTerakhir).toBeNull();
    expect(selesai.observasiDal.ventilatorTerakhir).not.toHaveBeenCalled();
  });

  it("jadwal dan warnanya mengikuti rencana dokter, sasaran SpO2 dari instruksi oksigen", async () => {
    const lembar = await layanan({
      terakhir: [jam("2027-01-03T05:00")],
      baris: [observasi("08:00", { mapArteri: 70 }), observasi("12:00", { mapArteri: 70 })],
      rencanaTercatat: [
        rencana({ jedaMenit: 60, mapMin: 65 }),
        rencana({ id: "r2", jedaMenit: 60, mapMin: 75, createdAt: jam("2027-01-02T11:00") }),
        rencana({ id: "r3", jedaMenit: 60, mapMin: 75, aksi: "Percepat", jedaPerawatMenit: 15, createdAt: jam("2027-01-02T13:00") }),
      ],
      oksigen: [{ kunjunganId: "ri", instruksi: { target: "88-92" }, instruksiAt: jam("2027-01-02T10:00"), berakhirAt: null, catatan: [{ jenis: "Mulai", waktu: jam("2027-01-02T10:00") }] }],
    }).muat("2027-01-02");
    expect(lembar.jadwal).toEqual({ jedaMenit: 15, asal: "Perawat", jatuhTempoAt: jam("2027-01-03T05:15").toISOString() });
    expect(lembar.baris.map(({ sasaran }) => [sasaran.map?.min, sasaran.spo2?.min])).toEqual([[65, undefined], [75, 88]]);
    expect(lembar.rencana).toMatchObject({ berlaku: { id: "r3" }, riwayat: [{ id: "r3" }, { id: "r2" }, { id: "r1" }], jedaRuanganMenit: 120, oksigen: { min: 88, maks: 92 } });
    expect(lembar.penilaian.map(({ kunci, wajib }) => [kunci, wajib])).toEqual([["nyeri", 6], ["sedasi", 6], ["delirium", 2]]);
  });
});
