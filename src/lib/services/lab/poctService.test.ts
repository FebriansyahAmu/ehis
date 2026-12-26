import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { PoctInput } from "@/lib/schemas/lab/poct";

const m = vi.hoisted(() => ({
  dal: { listByKunjungan: vi.fn(), cari: vi.fn(), batalkan: vi.fn() },
  order: { create: vi.fn(), findById: vi.fn() },
  hasil: { create: vi.fn() },
}));

vi.mock("@/lib/db/prisma", () => ({ transaction: async (jalan: (tx: object) => unknown) => jalan({}) }));
vi.mock("@/lib/dal/lab/poctDal", () => m.dal);
vi.mock("@/lib/dal/lab/labOrderDal", () => m.order);
vi.mock("@/lib/dal/lab/labResultDal", () => m.hasil);
vi.mock("./labResultService", () => ({ toValueDTO: (v: object) => v }));
vi.mock("@/lib/dal/kunjunganDal", () => ({
  findById: async () => ({
    id: "k1", waktuKunjungan: new Date("2026-12-26T00:00:00.000Z"), pasien: { gender: "L", tanggalLahir: new Date("1970-01-01T00:00:00.000Z") },
  }),
}));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Rina" }));
vi.mock("@/lib/services/tarif/katalogOrderService", () => ({ katalogOrderService: { lab: async () => () => ({ tarif: { harga: 25000 } }) } }));
vi.mock("@/lib/services/master/labTestService", () => ({
  labTestService: {
    listPoct: async () => [{
      id: "0199c3a0-0000-7000-8000-000000000001", kode: "GDS", nama: "Glukosa sewaktu", kategori: "Kimia Klinik", poct: true,
      parameters: [{ id: "g", nama: "Glukosa sewaktu", satuan: "mg/dL", tipeHasil: "Numerik", rujukan: [{ gender: "LP", low: 70, high: 140, criticalLow: 50, criticalHigh: 400 }] }],
    }],
  },
}));

import { makePoctService } from "./poctService";

const TES = "0199c3a0-0000-7000-8000-000000000001";
const KUNCI = `${TES}:g`;
const KINI = new Date("2026-12-26T03:00:00.000Z");
const rina = { userId: "u1", pegawaiId: "p1" } as unknown as Actor;
const layanan = makePoctService({ kini: () => KINI });

const isian = (nilai: string, perubahan: object = {}) => PoctInput.parse({
  labTestId: TES, waktu: "2026-12-26T02:55:00.000Z", alat: "Glukometer 3", values: [{ rowKey: KUNCI, nilai }], laporanKritis: [], ...perubahan,
});
const tersimpan = (perubahan: object = {}) => ({
  id: "o1", alat: "Glukometer 3", penulis: "Ns. Rina", catatan: null, authorUserId: "u1", diterimaAt: KINI, createdAt: KINI, dibatalkanAt: null, items: [{ labTestId: TES, namaTes: "Glukosa sewaktu" }], results: [], ...perubahan,
});

beforeEach(() => {
  vi.resetAllMocks();
  m.order.create.mockResolvedValue({ id: "o1" });
  m.dal.cari.mockResolvedValue(tersimpan());
});

describe("mencatat POCT", () => {
  it("harga dan penanda hasil ditentukan server", async () => {
    await layanan.catat("k1", isian("210"), rina);
    expect(m.order.create.mock.calls[0][0]).toMatchObject({ jenis: "POCT", status: "Selesai", penulis: "Ns. Rina", items: [{ harga: 25000 }] });
    expect(m.hasil.create.mock.calls[0][0]).toMatchObject({ values: [{ nilai: "210", flag: "H" }] });
  });

  it("nilai kritis yang belum dilaporkan ditolak", async () => {
    await expect(layanan.catat("k1", isian("35"), rina)).rejects.toThrow("Nilai kritis harus dilaporkan");
    expect(m.order.create).not.toHaveBeenCalled();
  });

  it.each([
    ["belum terjadi", "2026-12-26T04:00:00.000Z"],
    ["jauh sebelum pasien datang", "2026-12-25T10:00:00.000Z"],
  ])("menolak waktu yang %s", async (_, waktu) => {
    await expect(layanan.catat("k1", isian("100", { waktu }), rina)).rejects.toThrow();
    expect(m.order.create).not.toHaveBeenCalled();
  });

  it("menolak pemeriksaan yang bukan POCT", async () => {
    await expect(layanan.catat("k1", isian("100", { labTestId: "0199c3a0-0000-7000-8000-000000000009" }), rina)).rejects.toThrow("tidak bisa dikerjakan di ruangan");
  });

  it("kiriman ulang mengembalikan hasil yang sama, kecuali sudah dibatalkan", async () => {
    await expect(layanan.catat("k1", isian("100"), rina, "o1")).resolves.toMatchObject({ id: "o1" });
    expect(m.order.create).not.toHaveBeenCalled();
    m.dal.cari.mockResolvedValue(tersimpan({ dibatalkanAt: KINI }));
    await expect(layanan.catat("k1", isian("100"), rina, "o1")).rejects.toThrow("sudah dibatalkan");
  });
});

describe("membatalkan POCT", () => {
  it("hanya oleh pencatatnya dan hanya sekali", async () => {
    await expect(layanan.batal("k1", "o1", "salah pasien", { ...rina, userId: "u2" } as Actor)).rejects.toThrow("petugas yang mencatatnya");
    m.dal.batalkan.mockResolvedValue(0);
    await expect(layanan.batal("k1", "o1", "salah pasien", rina)).rejects.toThrow("sudah dibatalkan");
    m.dal.batalkan.mockResolvedValue(1);
    await layanan.batal("k1", "o1", "salah pasien", rina);
    expect(m.dal.batalkan.mock.calls.at(-1)?.[2]).toMatchObject({ alasanBatal: "salah pasien", dibatalkanOleh: "Ns. Rina" });
  });
});
