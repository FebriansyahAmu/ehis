import { beforeEach, describe, expect, it, vi } from "vitest";
import { susunKamus } from "@/lib/alergi/kenaliAlergen";
import type * as asliDal from "@/lib/dal/alergi/alergiPasienDal";
import { makeAlergiPasienService } from "./alergiPasienService";

vi.mock("@/lib/dal/alergi/alergiPasienDal", () => ({}));
vi.mock("@/lib/dal/alergi/kamusObatDal", () => ({ listObatBernama: vi.fn() }));
vi.mock("@/lib/dal/farmasi/klinisDal", () => ({}));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: vi.fn() }));

const dal = { listAlergi: vi.fn(), listAlergiPendaftaran: vi.fn(), pernahDinyatakanTanpaAlergi: vi.fn() };
const muatKamus = vi.fn(async () => susunKamus([{ generik: "Amoksisilin", dagang: "Amoxsan", zat: [{ kode: "91000404", nama: "Amoksisilin" }] }]));
const service = makeAlergiPasienService({ dal: dal as unknown as typeof asliDal, muatKamus });

const asesmen = (allergen: string, severity = "Ringan", ubahan: object = {}) =>
  ({ category: "Obat", allergen, reactions: ["Ruam"], severity, status: "Aktif", bzaKode: null, zatAktif: [], ...ubahan });

beforeEach(() => {
  muatKamus.mockClear();
  dal.listAlergi.mockResolvedValue([]);
  dal.listAlergiPendaftaran.mockResolvedValue([]);
  dal.pernahDinyatakanTanpaAlergi.mockResolvedValue(false);
});

describe("alergi pasien", () => {
  it("menggabungkan alergi dari pendaftaran, dan asesmen menang bila namanya sama", async () => {
    dal.listAlergi.mockResolvedValue([asesmen("Penisilin", "Berat")]);
    dal.listAlergiPendaftaran.mockResolvedValue([
      { nama: "penisilin", reaksi: null, tingkat: null },
      { nama: "Ibuprofen", reaksi: "Sesak", tingkat: "Sedang" },
    ]);
    const { daftar } = await service.muat("pasien");
    expect(daftar.map((a) => [a.allergen, a.severity, a.kategori])).toEqual([["Penisilin", "Berat", "Obat"], ["Ibuprofen", "Sedang", "Pendaftaran"]]);
  });

  it("merek dari pendaftaran dan asesmen lama dikenali lewat zat aktifnya", async () => {
    dal.listAlergi.mockResolvedValue([asesmen("Obat lama", "Berat", { bzaKode: "91000404" }), asesmen("Jamu pegal")]);
    dal.listAlergiPendaftaran.mockResolvedValue([{ nama: "Amoxsan", reaksi: null, tingkat: null }]);
    const { daftar } = await service.muat("pasien");
    expect(Object.fromEntries(daftar.map((a) => [a.allergen, [a.namaZat, a.dikenali]]))).toEqual({
      "Obat lama": [["Amoksisilin"], true], Amoxsan: [["Amoksisilin"], true], "Jamu pegal": [[], false],
    });
  });

  it("makanan tidak dicari di Master Obat, dan pasien tanpa alergi tidak memuatnya", async () => {
    await service.muat("pasien");
    expect(muatKamus).not.toHaveBeenCalled();
    dal.listAlergi.mockResolvedValue([asesmen("Udang", "Ringan", { category: "Makanan" })]);
    expect((await service.muat("pasien")).daftar[0]).toMatchObject({ dikenali: true, namaZat: [] });
  });

  it("tidak menyebut pasien bebas alergi bila pendaftaran mencatat alergi", async () => {
    dal.pernahDinyatakanTanpaAlergi.mockResolvedValue(true);
    dal.listAlergiPendaftaran.mockResolvedValue([{ nama: "Sulfa", reaksi: null, tingkat: null }]);
    expect((await service.muat("pasien")).dinyatakanTidakAda).toBe(false);
    dal.listAlergiPendaftaran.mockResolvedValue([]);
    expect((await service.muat("pasien")).dinyatakanTidakAda).toBe(true);
  });
});
