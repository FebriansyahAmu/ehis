import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { TambahanLabInput } from "@/lib/schemas/lab/tambahan";

const m = vi.hoisted(() => ({
  dal: { findById: vi.fn(), listTambahan: vi.fn(), create: vi.fn() },
  kunjungan: vi.fn(),
  kunci: vi.fn(),
  layanan: ["1", "2", "3"].map((n) => ({ labTest: { id: `0199c3a0-0000-7000-8000-00000000000${n}` } })),
  petugas: vi.fn(),
}));

vi.mock("@/lib/dal/lab/labOrderDal", () => m.dal);
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: m.kunjungan, kunci: m.kunci }));
vi.mock("@/lib/dal/master/layananUnitLabDal", () => ({ listAssignedLabTest: async () => m.layanan }));
vi.mock("./labAssignment", () => ({ assertActorAssignedToLab: m.petugas }));
vi.mock("./labOrderService", () => ({ toDTO: (o: object) => o }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Analis Dewi" }));
vi.mock("@/lib/services/tarif/katalogOrderService", () => ({ katalogOrderService: { lab: async () => () => ({ tarif: { harga: 60000 } }) } }));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => ({
  listDokterKunjungan: async () => [],
  pastikanDokter: async (pegawaiId: string) => ({ pegawaiId, nama: "dr. Budi" }),
}));
vi.mock("@/lib/services/master/labTestService", () => ({
  labTestService: {
    getByIds: async (ids: string[]) => ids.filter((id) => !id.endsWith("5")).map((id) => ({
      id, kode: "K", nama: id.endsWith("1") ? "Kalium" : "Magnesium", kategori: "Kimia Klinik", spesimen: id.endsWith("3") ? "Urine" : "Serum", batasTambahanJam: 4,
    })),
  },
}));

import { makeTambahanLabService } from "./tambahanLabService";

const KALIUM = "0199c3a0-0000-7000-8000-000000000001";
const MAGNESIUM = "0199c3a0-0000-7000-8000-000000000002";
const URINE = "0199c3a0-0000-7000-8000-000000000003";
const TIDAK_DILAYANI = "0199c3a0-0000-7000-8000-000000000004";
const DIHAPUS = "0199c3a0-0000-7000-8000-000000000005";
const TERIMA = new Date("2026-12-26T01:00:00.000Z");
const dewi = { userId: "u1", pegawaiId: "p1" } as unknown as Actor;
const jam = (n: number) => makeTambahanLabService({ kini: () => new Date(TERIMA.getTime() + n * 3_600_000) });
const isian = (perubahan: object = {}) => TambahanLabInput.parse({ tes: [MAGNESIUM], dokterId: KALIUM, cara: "Telepon", ...perubahan });

const ASAL = {
  id: "o1", kunjunganId: "k1", status: "Diterima", labKode: "LAB", labNama: "Laboratorium", prioritas: "Rutin", tambahanDariId: null, deletedAt: null,
  diterimaAt: TERIMA, diterimaOleh: "Analis Ani", diterimaOlehPegawaiId: "p9", createdAt: TERIMA, items: [{ labTestId: KALIUM }],
};

beforeEach(() => {
  vi.resetAllMocks();
  m.dal.findById.mockImplementation(async (id: string) => (id === "o1" ? ASAL : null));
  m.dal.listTambahan.mockResolvedValue([]);
  m.dal.create.mockImplementation(async (data: object) => data);
  m.kunjungan.mockResolvedValue({ id: "k1", status: "InService", lockedAt: null });
});

describe("pemeriksaan tambahan", () => {
  it("memakai waktu sampel asal, nama dokter dan harga dari server", async () => {
    await expect(jam(2).buat("o1", isian(), dewi)).resolves.toMatchObject({
      jenis: "Tambahan", tambahanDariId: "o1", status: "Diterima", diterimaAt: TERIMA, peminta: "dr. Budi", penulis: "Analis Dewi", items: [{ harga: 60000 }],
    });
  });

  it("menolak sampel yang terlalu lama dan pemeriksaan yang sudah ada", async () => {
    await expect(jam(5).buat("o1", isian(), dewi)).rejects.toThrow("Perlu sampel baru");
    await expect(jam(2).buat("o1", isian({ tes: [KALIUM] }), dewi)).rejects.toThrow("sudah ada di order ini");
    expect(m.dal.create).not.toHaveBeenCalled();
  });

  it("menolak pemeriksaan yang tidak dilayani lab ini atau sudah dihapus dari katalog", async () => {
    for (const tes of [TIDAK_DILAYANI, DIHAPUS]) await expect(jam(2).buat("o1", isian({ tes: [MAGNESIUM, tes] }), dewi)).rejects.toThrow("tidak lagi tersedia");
    expect(m.dal.create).not.toHaveBeenCalled();
  });

  it("memeriksa ulang sesudah mengunci, supaya dua analis tidak membuat pemeriksaan yang sama", async () => {
    m.kunci.mockImplementation(async () => {
      m.dal.listTambahan.mockResolvedValue([{ status: "Diterima", items: [{ labTestId: MAGNESIUM }] }]);
    });
    await expect(jam(2).buat("o1", isian(), dewi)).rejects.toThrow("sudah ada di order ini");
    m.dal.listTambahan.mockResolvedValue([]);
    m.kunci.mockImplementation(async () => {
      m.dal.findById.mockResolvedValue({ ...ASAL, status: "Dibatalkan" });
    });
    await expect(jam(2).buat("o1", isian(), dewi)).rejects.toThrow("sudah dibatalkan");
    expect(m.dal.create).not.toHaveBeenCalled();
  });

  it("jenis sampel yang berbeda wajib beralasan", async () => {
    await expect(jam(2).buat("o1", isian({ tes: [URINE] }), dewi)).rejects.toThrow("Tulis alasan");
    await expect(jam(2).buat("o1", isian({ tes: [URINE], alasan: "Sampel urine dititipkan" }), dewi)).resolves.toMatchObject({ catatan: "Sampel urine dititipkan" });
  });

  it("hanya petugas Lab, dan tidak pada kunjungan yang terkunci", async () => {
    m.petugas.mockRejectedValueOnce(new Error("belum ditugaskan"));
    await expect(jam(2).buat("o1", isian(), dewi)).rejects.toThrow("belum ditugaskan");
    m.kunjungan.mockResolvedValue({ id: "k1", status: "Completed", lockedAt: TERIMA });
    await expect(jam(2).buat("o1", isian(), dewi)).rejects.toThrow("terkunci");
  });

  it("kiriman ulang tidak membuat order kedua", async () => {
    m.dal.findById.mockImplementation(async (id: string) => (id === "o1" ? ASAL : { id: "o2", authorUserId: "u1", deletedAt: null }));
    await expect(jam(2).buat("o1", isian(), dewi, "o2")).resolves.toMatchObject({ id: "o2" });
    expect(m.dal.create).not.toHaveBeenCalled();
  });
});
