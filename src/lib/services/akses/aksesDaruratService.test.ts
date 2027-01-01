import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Akses, HakAkses } from "@/lib/akses/hakAkses";
import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";

vi.mock("@/lib/dal/akses/aksesDaruratDal", () => ({}));
vi.mock("@/lib/dal/kunjunganDal", () => ({}));
vi.mock("@/lib/dal/pegawaiDal", () => ({}));
vi.mock("./aksesPasien", () => ({ periksaAkses: vi.fn() }));

import { makeAksesDaruratService } from "./aksesDaruratService";

const ACTOR = { userId: "u-1", pegawaiId: "p-1" } as Actor;
const KUNJUNGAN = { id: "k-1", patientId: "pasien-1", unit: "RawatInap", areaRawat: "Intensif" };
const dal = { buat: vi.fn(), daftar: vi.fn(), cariDirawat: vi.fn(), namaRuangan: vi.fn() };
const findById = vi.fn();
const periksaAkses = vi.fn();
const layanan = makeAksesDaruratService({
  dal: dal as never, kunjunganDal: { findById }, periksaAkses, namaPetugas: async () => "dr. Rina", clock: fixedClock("2027-01-01T05:00:00.000Z"),
});

const akses = (hak: HakAkses | null, patch: Partial<Akses> = {}): Akses => ({ bebas: false, dalamUnit: false, menegakkan: true, dirawat: true, hak, ...patch });
const buka = () => layanan.buka({ kunjunganId: "k-1", sebab: "kondisi_gawat", keterangan: "" }, ACTOR);

beforeEach(() => {
  vi.clearAllMocks();
  findById.mockResolvedValue(KUNJUNGAN);
  dal.namaRuangan.mockResolvedValue(new Map([["r-1", "ICU Lantai 2"]]));
});

describe("membuka akses darurat", () => {
  it("berlaku 4 jam untuk satu pasien, atas nama pemilik akunnya", async () => {
    periksaAkses.mockResolvedValue(akses(null));
    await expect(buka()).resolves.toEqual({ kunjunganId: "k-1", area: "Intensif", sampai: "2027-01-01T09:00:00.000Z" });
    expect(dal.buat).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      userId: "u-1", pegawaiId: "p-1", pegawaiNama: "dr. Rina", patientId: "pasien-1", kunjunganId: "k-1", area: "Intensif", sebab: "kondisi_gawat", keterangan: null,
    }));
  });

  it("petugas yang hanya boleh membaca tetap bisa membukanya", async () => {
    periksaAkses.mockResolvedValue(akses({ jalur: "pernah_merawat", tulis: false, sampai: null }));
    await buka();
    expect(dal.buat).toHaveBeenCalledOnce();
  });

  it.each([
    ["petugas area", { jalur: "area", tulis: true, sampai: null }, null],
    ["akses darurat yang masih berlaku", { jalur: "darurat", tulis: true, sampai: new Date("2027-01-01T06:00:00.000Z") }, "2027-01-01T06:00:00.000Z"],
  ] as const)("tidak mencatat apa pun untuk %s", async (_nama, hak, sampai) => {
    periksaAkses.mockResolvedValue(akses(hak));
    await expect(buka()).resolves.toMatchObject({ sampai });
    expect(dal.buat).not.toHaveBeenCalled();
  });

  it("ditolak sesudah pasien pulang", async () => {
    periksaAkses.mockResolvedValue(akses(null, { dirawat: false }));
    await expect(buka()).rejects.toThrow("sedang dirawat");
    expect(dal.buat).not.toHaveBeenCalled();
  });
});

describe("mencari pasien", () => {
  it("hanya memberi pengenal dan tempatnya", async () => {
    dal.cariDirawat.mockResolvedValue([{ ...KUNJUNGAN, ruanganId: "r-1", pasien: { nama: "Joko", noRm: "27010001" } }]);
    periksaAkses.mockResolvedValue(akses(null));
    await expect(layanan.cari({ noRm: "27010001" }, ACTOR)).resolves.toEqual([
      { kunjunganId: "k-1", nama: "Joko", noRm: "27010001", area: "Intensif", ruangan: "ICU Lantai 2", bisaDibuka: false },
    ]);
  });
});
