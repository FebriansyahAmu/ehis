import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findById: vi.fn(),
  create: vi.fn(),
  listObatDiserahkan: vi.fn(),
  listAsalObat: vi.fn(),
  listBatchDiserahkan: vi.fn(),
  jumlahMasukStok: vi.fn(async () => new Map()),
  terima: vi.fn(),
  terimaItem: vi.fn(),
  petaTroli: vi.fn(),
  tandaiBerubah: vi.fn(),
  masukkan: vi.fn(),
  koreksi: vi.fn(),
  saksi: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/pengembalian/pengembalianDal", () => palsu);
vi.mock("@/lib/dal/billing/invoiceDal", () => ({ tandaiBerubah: palsu.tandaiBerubah }));
vi.mock("@/lib/dal/inventory/stockDal", () => ({ findLocationNames: vi.fn() }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: async () => ({ id: "k-1" }), kunci: async () => {} }));
vi.mock("@/lib/dal/resep/troliDal", () => ({ petaTroli: palsu.petaTroli, listPenggantian: async () => [] }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Rina" }));
vi.mock("@/lib/services/billing/koreksiTagihanService", () => ({ koreksiPengembalian: palsu.koreksi }));
vi.mock("@/lib/services/inventory/masukObatService", () => ({ masukkanObat: palsu.masukkan }));
vi.mock("@/lib/services/obat/acuanObatService", () => ({ acuanObatService: { peta: async () => new Map([["OB-1", { satuan: "Vial" }]]) } }));
vi.mock("@/lib/services/petugasKedua/petugasKeduaService", () => ({
  listPetugasKedua: vi.fn(),
  PENDAMPING_NARKOTIKA: {},
  petugasKeduaService: { konfirmasi: vi.fn(), terima: palsu.saksi },
  petugasKeduaWajib: (_syarat: object, keperluan: string) => new Error(`wajib mengonfirmasi ${keperluan}`),
}));

import type { Actor } from "@/lib/auth/actor";
import { makePengembalianService } from "./pengembalianService";

const KINI = new Date("2026-12-26T02:00:00Z");
const AKTOR = { userId: "u-1", pegawaiId: "p-1" } as unknown as Actor;
const layanan = makePengembalianService({ clock: { now: () => KINI } });

const diserahkan = (ubahan: object = {}) => ({
  id: "i-1", kodeObat: "OB-1", namaObat: "Seftriakson", kategori: "Reguler", isHAM: false, jumlah: 10,
  order: { updatedAt: KINI, dispensings: [{ createdAt: KINI }] }, ...ubahan,
});
const dokumen = (ubahan: object = {}) => ({
  id: "d-1", kunjunganId: "k-1", status: "Draft", catatan: "", perawatPenyerah: "Ns. Rina", apotekerPenerima: "", saksi: null,
  verifiedAt: null, createdAt: KINI,
  items: [{
    id: "di-1", resepItemId: "i-1", namaObat: "Seftriakson", satuan: "vial", isHAM: false, isNarPsi: false, jumlahKembalikan: 6,
    kondisi: "Baik", alasan: "Pasien Pulang", jumlahDiterima: null, kondisiDiterima: null, dikreditkan: false, ...ubahan,
  }],
});

beforeEach(() => {
  vi.resetAllMocks();
  palsu.listObatDiserahkan.mockResolvedValue([diserahkan()]);
  palsu.petaTroli.mockResolvedValue(new Map());
  palsu.jumlahMasukStok.mockResolvedValue(new Map());
  palsu.create.mockResolvedValue(dokumen());
});

describe("mencatat pengembalian", () => {
  const buat = (jumlah: number, resepItemId = "i-1") => layanan.buat("k-1", {
    catatan: "", items: [{ resepItemId, jumlah, kondisi: "Baik", alasan: "Pasien Pulang" }],
  }, AKTOR);

  it("nama, satuan, dan jumlah yang diserahkan diambil server", async () => {
    await buat(6);
    expect(palsu.create.mock.calls[0][0]).toMatchObject({
      tanggal: "2026-12-26", perawatPenyerah: "Ns. Rina",
      items: [{ resepItemId: "i-1", namaObat: "Seftriakson", satuan: "vial", jumlahDispensasi: 10, jumlahKembalikan: 6 }],
    });
  });

  it("tidak bisa melebihi sisa obat pasien: dikurangi yang kembali ke troli dan yang sudah dikembalikan", async () => {
    palsu.petaTroli.mockResolvedValue(new Map([["i-1", { jumlah: 10, dipakai: 2, diganti: 2, kembali: 3 }]]));
    await expect(buat(6)).rejects.toThrow("paling banyak bisa dikembalikan 5 vial");
    await expect(buat(5)).resolves.toBeDefined();
    await expect(buat(1, "obat-lain")).rejects.toThrow("belum pernah diserahkan");
  });
});

describe("pemeriksaan oleh Farmasi", () => {
  const periksa = (ubahan: object = {}, bukti?: string) =>
    layanan.periksa("d-1", { items: [{ id: "di-1", jumlah: 6, kondisi: "Baik", ...ubahan }], buktiSaksi: bukti }, AKTOR);
  const hasil = () => palsu.terimaItem.mock.calls[0]?.[1];

  beforeEach(() => {
    palsu.findById.mockResolvedValue(dokumen());
    palsu.tandaiBerubah.mockResolvedValue(true);
    palsu.terima.mockResolvedValue(1);
    palsu.listAsalObat.mockResolvedValue([{ id: "i-1", kodeObat: "OB-1", resepOrderId: "r-1", order: { depoKode: "DEPO" } }]);
    palsu.listBatchDiserahkan.mockResolvedValue([{ resepItemId: "i-1", batchNo: "SFT-1", kedaluwarsa: null, jumlah: 10 }]);
  });

  it("obat yang baik kembali ke stok depo dan mengurangi tagihan", async () => {
    await expect(periksa()).resolves.toMatchObject({ nota: null });
    expect(palsu.masukkan.mock.calls[0]).toMatchObject([
      { tempat: { kode: "DEPO" }, kodeObat: "OB-1", jumlah: 6, asal: [{ batchNo: "SFT-1" }], sudahMasuk: 0 },
      { refType: "RESEP_RETUR", refId: "r-1" }, {},
    ]);
    expect(palsu.koreksi).not.toHaveBeenCalled();
    expect(hasil()).toEqual({ jumlahDiterima: 6, kondisiDiterima: "Baik", dikreditkan: true });
  });

  it("yang dihitung Farmasi yang berlaku, dan obat rusak tidak kembali ke stok", async () => {
    await periksa({ jumlah: 4 });
    expect(hasil()).toMatchObject({ jumlahDiterima: 4, dikreditkan: true });
    palsu.masukkan.mockClear();
    palsu.terimaItem.mockClear();
    await periksa({ kondisi: "Rusak" });
    expect(hasil()).toEqual({ jumlahDiterima: 6, kondisiDiterima: "Rusak", dikreditkan: false });
    expect(palsu.masukkan).not.toHaveBeenCalled();
    await expect(periksa({ jumlah: 7 })).rejects.toThrow("tidak bisa diterima lebih dari 6");
  });

  it("tagihan yang sudah final dikurangi lewat nota koreksi, hanya untuk obat yang baik", async () => {
    palsu.tandaiBerubah.mockResolvedValue(false);
    palsu.koreksi.mockResolvedValue({ nomor: "NK/2026/12/00001", total: 60_000, lebihBayar: 60_000 });
    await expect(periksa()).resolves.toMatchObject({ nota: { nomor: "NK/2026/12/00001", lebihBayar: 60_000 } });
    expect(palsu.koreksi.mock.calls[0]).toEqual([
      { kunjunganId: "k-1", pengembalianId: "d-1", obat: [{ resepOrderId: "r-1", resepItemId: "i-1", jumlah: 6 }] }, "Ns. Rina", AKTOR, {},
    ]);
    await periksa({ kondisi: "Rusak" });
    expect(palsu.koreksi.mock.lastCall?.[0].obat).toEqual([]);
  });

  it("ditolak bila sudah diperiksa petugas lain", async () => {
    palsu.terima.mockResolvedValue(0);
    await expect(periksa()).rejects.toThrow("sudah diperiksa Farmasi");
    expect(palsu.masukkan).not.toHaveBeenCalled();
  });

  it("narkotika wajib disaksikan", async () => {
    palsu.findById.mockResolvedValue(dokumen({ isNarPsi: true }));
    await expect(periksa()).rejects.toThrow("wajib mengonfirmasi pengembalian narkotika");
    palsu.saksi.mockResolvedValue({ pegawaiId: "p-2", nama: "Ns. Dewi", profesi: "Perawat", bukti: "b-1" });
    await periksa({}, "bukti");
    expect(palsu.terima.mock.calls[0][1]).toMatchObject({ saksi: "Ns. Dewi", saksiPegawaiId: "p-2", saksiBukti: "b-1" });
  });
});
