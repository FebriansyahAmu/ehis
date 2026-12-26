import { beforeEach, describe, expect, it, vi } from "vitest";
import * as asliDal from "@/lib/dal/alergi/alergiPasienDal";
import { makeAlergiPasienService } from "./alergiPasienService";

vi.mock("@/lib/dal/alergi/alergiPasienDal", () => ({}));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: vi.fn() }));

const dal = { listAlergi: vi.fn(), listAlergiPendaftaran: vi.fn(), pernahDinyatakanTanpaAlergi: vi.fn() };
const service = makeAlergiPasienService({ dal: dal as unknown as typeof asliDal });

const asesmen = (allergen: string, severity = "Ringan") => ({ category: "Obat", allergen, reactions: ["Ruam"], severity, status: "Aktif", bzaKode: null });

beforeEach(() => {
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

  it("tidak menyebut pasien bebas alergi bila pendaftaran mencatat alergi", async () => {
    dal.pernahDinyatakanTanpaAlergi.mockResolvedValue(true);
    dal.listAlergiPendaftaran.mockResolvedValue([{ nama: "Sulfa", reaksi: null, tingkat: null }]);
    expect((await service.muat("pasien")).dinyatakanTidakAda).toBe(false);
    dal.listAlergiPendaftaran.mockResolvedValue([]);
    expect((await service.muat("pasien")).dinyatakanTidakAda).toBe(true);
  });
});
