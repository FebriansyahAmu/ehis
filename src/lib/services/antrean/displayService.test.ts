import { beforeEach, describe, expect, it, vi } from "vitest";

const antreanDal = vi.hoisted(() => ({ hitungMengantre: vi.fn(), hitungPerPoli: vi.fn(), listResepMenunggu: vi.fn() }));
const listPosFarmasi = vi.hoisted(() => vi.fn());
const riwayatDal = vi.hoisted(() => ({
  listPanggilan: vi.fn(),
  listPanggilanFarmasi: vi.fn(),
  listPanggilanPoli: vi.fn(),
  findPanggilan: vi.fn(),
}));
vi.mock("@/lib/dal/antrean/antreanDal", () => antreanDal);
vi.mock("@/lib/dal/antrean/riwayatDal", () => riwayatDal);
vi.mock("@/lib/dal/antrean/pengaturanDal", () => ({ listPoliDipakai: () => [], listPosFarmasi }));
vi.mock("@/lib/dal/master/jadwalDokterDal", () => ({ listPraktikPoli: () => [] }));
vi.mock("@/lib/services/actorName", () => ({ namaTampilPegawai: (p: { namaLengkap: string }) => p.namaLengkap }));

import { fixedClock } from "@/lib/core/clock";
import type { PanggilanEntity, PanggilanPoliEntity } from "@/lib/dal/antrean/riwayatDal";
import { makeDisplayService, pilihFarmasi, pilihPoli, type IsiPoli } from "./displayService";

const KINI = new Date("2026-12-23T02:00:00.000Z");
const layanan = makeDisplayService({ clock: fixedClock(KINI) });

const riwayat = (id: string, antreanId: string, ubah: Partial<PanggilanEntity> = {}): PanggilanEntity => ({
  id,
  aksi: "panggilAdmisi",
  waktu: KINI,
  loket: { nama: "Loket 2" },
  antrean: {
    id: antreanId,
    status: "DipanggilAdmisi",
    awalan: "B",
    angka: 4,
    poliAwalan: "JAN",
    poliAngka: 2,
    farmasiAngka: null,
    poli: { location: { nama: "Poli Jantung" } },
  },
  ...ubah,
});

const panggilanPoli = (poliId: string | null, pasien: string | null, dokter: string | null): PanggilanPoliEntity => ({
  ...riwayat("r-1", "a-1", { aksi: "panggilPoli", loket: null }),
  panggilanKe: 2,
  antrean: {
    ...riwayat("r-1", "a-1").antrean!,
    status: "DipanggilPoli",
    poliId,
    pasien: pasien === null ? null : { nama: pasien },
    dokter: dokter === null ? null : ({ pegawai: { namaLengkap: dokter } } as never),
  },
});

beforeEach(() => {
  vi.resetAllMocks();
  antreanDal.hitungMengantre.mockResolvedValue(new Map([["MenungguAdmisi", 3]]));
  riwayatDal.listPanggilan.mockResolvedValue([]);
});

describe("displayService", () => {
  it("satu baris per nomor: panggilan terakhir beserta jumlah panggilannya", async () => {
    riwayatDal.listPanggilan.mockImplementation(async (aksi: string) =>
      aksi === "panggilAdmisi" ? [riwayat("r-3", "a-1"), riwayat("r-2", "a-2"), riwayat("r-1", "a-1")] : [],
    );
    const { panggilan, menunggu } = await layanan.tampil();
    expect(panggilan.map((p) => [p.id, p.panggilanKe])).toEqual([["r-3", 2], ["r-2", 1]]);
    expect(panggilan[0]).toMatchObject({ nomor: "B-04", tahap: "Admisi", tujuan: "Loket 2", poli: "Poli Jantung", masihDipanggil: true });
    expect(menunggu).toEqual({ Admisi: 3, Poli: 0, Farmasi: 0 });
  });

  it("nomor yang sudah dilayani tidak lagi disebut sedang dipanggil", async () => {
    const dilayani = riwayat("r-1", "a-1");
    dilayani.antrean!.status = "DilayaniAdmisi";
    riwayatDal.listPanggilan.mockResolvedValueOnce([dilayani]);
    expect((await layanan.isi()).panggilan[0].masihDipanggil).toBe(false);
  });

  it("panggilan poli diarahkan ke polinya, farmasi ke farmasi", async () => {
    riwayatDal.listPanggilan.mockImplementation(async (aksi: string) => [riwayat(aksi, "a-1", { aksi, loket: null })]);
    const { panggilan } = await layanan.isi();
    expect(panggilan.map((p) => p.tujuan)).toEqual(["Loket pendaftaran", "Poli Jantung", "Farmasi"]);
  });

  it.each([
    ["tanpa nomor farmasi, farmasi memanggil nomor poli", {}, "JAN-02"],
    ["farmasi memanggil nomor farmasinya", { farmasiAngka: 7 }, "FA-007"],
  ])("setiap tahap memanggil nomornya sendiri: %s", async (_, nomor, diFarmasi) => {
    riwayatDal.listPanggilan.mockImplementation(async (aksi: string) => {
      const p = riwayat(aksi, "a-1", { aksi });
      return [{ ...p, antrean: { ...p.antrean, ...nomor } }];
    });
    const { panggilan } = await layanan.isi();
    expect(panggilan.map((p) => p.nomor)).toEqual(["B-04", "JAN-02", diFarmasi]);
    expect(panggilan.map((p) => p.tujuan)).toEqual(["Loket 2", "Poli Jantung", "Loket 2"]);
  });

  it("tidak membawa data pasien ke layar", async () => {
    riwayatDal.findPanggilan.mockResolvedValue(riwayat("r-1", "a-1"));
    expect(Object.keys(await layanan.panggilan("r-1")).sort()).toEqual(
      ["dipanggilAt", "id", "masihDipanggil", "nomor", "panggilanKe", "poli", "tahap", "tujuan"],
    );
  });

  it("panggilan yang bukan milik hari ini tidak ditemukan", async () => {
    riwayatDal.findPanggilan.mockResolvedValue(null);
    await expect(layanan.panggilan("r-9")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("display farmasi", () => {
  const panggilanFarmasi = (id: string, antreanId: string, nama: string, posId = "pos-1") => {
    const p = riwayat(id, antreanId, { aksi: "panggilFarmasi" });
    const nomor = { status: "DipanggilFarmasi", farmasiAngka: 7 };
    return { ...p, loket: { nama: "Loket farmasi 1", posId }, antrean: { ...p.antrean!, ...nomor, pasien: { nama } } };
  };
  const resep = (depoKode: string) => [{ status: "Ditelaah", depoKode, depoNama: depoKode }];

  beforeEach(() => {
    listPosFarmasi.mockResolvedValue([
      { id: "pos-1", nama: "Farmasi lantai 1", depo: ["RJ"], namaDepo: ["Depo Rawat Jalan"] },
      { id: "pos-2", nama: "Farmasi pusat", depo: [], namaDepo: [] },
    ]);
    antreanDal.listResepMenunggu.mockResolvedValue([resep("RJ"), resep("RJ"), resep("PUSAT")]);
  });

  it("memuat nama pasien, loket tujuan, dan jumlah yang menunggu di farmasi saja", async () => {
    riwayatDal.listPanggilanFarmasi.mockResolvedValue([
      panggilanFarmasi("r-3", "a-1", "Budi Santoso"),
      panggilanFarmasi("r-2", "a-2", "Siti Aminah"),
      panggilanFarmasi("r-1", "a-1", "Budi Santoso"),
    ]);
    const { panggilan, menunggu } = await layanan.tampilFarmasi([]);
    expect(panggilan.map((p) => [p.id, p.pasien, p.panggilanKe])).toEqual([
      ["r-3", "Budi Santoso", 2],
      ["r-2", "Siti Aminah", 1],
    ]);
    expect(panggilan[0]).toMatchObject({ nomor: "FA-007", tahap: "Farmasi", tujuan: "Loket farmasi 1", masihDipanggil: true });
    expect(menunggu).toEqual({ Admisi: 0, Poli: 0, Farmasi: 3 });
  });

  it("layar satu pos hanya memuat panggilan dan pasien menunggu pos itu", async () => {
    riwayatDal.listPanggilanFarmasi.mockResolvedValue([
      panggilanFarmasi("r-3", "a-1", "Budi Santoso", "pos-2"),
      panggilanFarmasi("r-2", "a-1", "Budi Santoso", "pos-1"),
      panggilanFarmasi("r-1", "a-2", "Siti Aminah", "pos-1"),
    ]);
    const isi = await layanan.isiFarmasi();
    const layar = (...pos: string[]) => {
      const { panggilan, menunggu } = pilihFarmasi(isi, pos);
      return [panggilan.map((p) => p.pasien), menunggu.Farmasi];
    };
    expect(layar("pos-1")).toEqual([["Siti Aminah"], 2]);
    expect(layar("pos-2")).toEqual([["Budi Santoso"], 3]);
    expect(layar("pos-1", "pos-2")).toEqual([["Budi Santoso", "Siti Aminah"], 3]);
  });

  it("daftar pos menyebut depo yang dilayaninya", async () => {
    expect(await layanan.daftarPosFarmasi()).toEqual([
      { id: "pos-1", nama: "Farmasi lantai 1", ket: "Depo Rawat Jalan" },
      { id: "pos-2", nama: "Farmasi pusat", ket: "Semua depo" },
    ]);
  });
});

describe("display poliklinik", () => {
  it("panggilan membawa nama pasien, dokter, dan nomor polinya", async () => {
    riwayatDal.listPanggilanPoli.mockResolvedValue([panggilanPoli("poli-1", "Budi Santoso", "dr. Uji")]);
    antreanDal.hitungPerPoli.mockResolvedValue(new Map([["poli-1", 4]]));
    const { panggilan, menunggu } = await layanan.tampilPoli([]);
    expect(panggilan).toEqual([
      expect.objectContaining({
        nomor: "JAN-02",
        tujuan: "Poli Jantung",
        pasien: "Budi Santoso",
        dokter: "dr. Uji",
        panggilanKe: 2,
        masihDipanggil: true,
      }),
    ]);
    expect(menunggu.Poli).toBe(4);
  });

  it("tetap tampil tanpa nama bila pasien atau dokternya belum tercatat", async () => {
    riwayatDal.listPanggilanPoli.mockResolvedValue([panggilanPoli("poli-1", null, null), panggilanPoli(null, "X", null)]);
    antreanDal.hitungPerPoli.mockResolvedValue(new Map());
    const { panggilan } = await layanan.tampilPoli([]);
    expect(panggilan).toHaveLength(1);
    expect(panggilan[0].pasien).toBeUndefined();
  });

  it("layar satu poli tidak menerima nama pasien poli lain", () => {
    const panggil = (tempatId: string, pasien: string) =>
      ({ tempatId, panggilan: { id: pasien, pasien } }) as IsiPoli["panggilan"][number];
    const isi: IsiPoli = {
      panggilan: [panggil("poli-1", "Budi"), panggil("poli-2", "Siti")],
      menunggu: new Map([["poli-1", 4], ["poli-2", 3]]),
    };
    expect(pilihPoli(isi, ["poli-2"])).toEqual({
      panggilan: [{ id: "Siti", pasien: "Siti" }],
      menunggu: { Admisi: 0, Poli: 3, Farmasi: 0 },
    });
    expect(pilihPoli(isi, [])).toMatchObject({ menunggu: { Poli: 7 }, panggilan: [{ id: "Budi" }, { id: "Siti" }] });
  });
});
