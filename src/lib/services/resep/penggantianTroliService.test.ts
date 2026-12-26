import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  listPerluDiganti: vi.fn(),
  findPerluDiganti: vi.fn(),
  createPenggantian: vi.fn(),
  findPenggantian: vi.fn(),
  kunci: vi.fn(),
  keluarkan: vi.fn(),
  terima: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/resep/troliDal", () => palsu);
vi.mock("@/lib/dal/resep/resepDal", () => ({ kunci: palsu.kunci }));
vi.mock("@/lib/dal/inventory/stockDal", () => ({ findLocationNames: async () => [{ id: "ruang-1", nama: "Bangsal Melati" }] }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Apt. Lia" }));
vi.mock("@/lib/services/inventory/keluarObatService", () => ({
  keluarObatService: { keluarkan: palsu.keluarkan, stokDepo: async () => new Map([["obat-1", { jumlah: 8, batch: [{ id: "sb-1", batchNo: "ADR-1", kedaluwarsa: "2027-05-31", jumlah: 8 }] }]]) },
}));
vi.mock("@/lib/services/obat/acuanObatService", () => ({ acuanObatService: { peta: async () => new Map([["OB-1", { id: "obat-1", satuan: "Ampul" }]]) } }));
vi.mock("@/lib/services/petugasKedua/petugasKeduaService", () => ({
  listPetugasKedua: vi.fn(),
  PENDAMPING_NARKOTIKA: {},
  petugasKeduaService: { konfirmasi: vi.fn(), terima: palsu.terima },
  petugasKeduaWajib: (_syarat: object, keperluan: string) => new Error(`wajib mengonfirmasi ${keperluan}`),
}));

import type { Actor } from "@/lib/auth/actor";
import type { PenggantianInput } from "@/lib/schemas/resep/penggantian";
import { makePenggantianTroliService } from "./penggantianTroliService";

const APOTEKER = { userId: "u-1", pegawaiId: "p-1" } as unknown as Actor;
const troli = (ubahan: object = {}) => ({
  resepItemId: "i-1", resepId: "r-1", kunjunganId: "k-1", statusResep: "Menunggu", kodeObat: "OB-1", namaObat: "Epinefrin", kategori: "Reguler",
  depoKode: "DEPO", depoNama: "Depo RI", noRM: "26010001", namaPasien: "Joko", ruanganId: "ruang-1", hentiSebelumSerah: false,
  jumlah: 10, dipakai: 3, diganti: 1, kembali: 0, ...ubahan,
});
const layanan = makePenggantianTroliService({ clock: { now: () => new Date("2026-12-26T02:00:00Z") } });
const ganti = (ubahan: Partial<PenggantianInput> = {}) => layanan.ganti("i-1", { jumlah: 2, batch: [], ...ubahan }, APOTEKER, "g-1");
const tersimpan = () => palsu.createPenggantian.mock.calls[0]?.[0];

beforeEach(() => {
  vi.resetAllMocks();
  palsu.listPerluDiganti.mockResolvedValue([troli()]);
  palsu.findPerluDiganti.mockResolvedValue(troli());
  palsu.keluarkan.mockResolvedValue(new Map([["i-1", [{ batchId: "sb-1", batchNo: "ADR-1", kedaluwarsa: "2027-05-31", jumlah: 2 }]]]));
});

describe("obat troli yang perlu diganti", () => {
  it("menyebut ruangan, sisa yang belum diganti, dan batch yang disarankan", async () => {
    await expect(layanan.daftar(APOTEKER)).resolves.toMatchObject([{
      ruangan: "Bangsal Melati", satuan: "ampul", jumlah: 2, stok: 8, dariObatPasien: false, saranBatch: [{ batchNo: "ADR-1", jumlah: 2 }],
    }]);
  });

  it("keluar dari stok depo bila obat pasiennya belum diserahkan", async () => {
    await ganti();
    expect(palsu.keluarkan.mock.calls[0]).toMatchObject(["DEPO", [{ kodeObat: "OB-1", jumlah: 2 }], { refType: "PENGGANTIAN_OBAT", refId: "r-1" }, {}]);
    expect(tersimpan()).toMatchObject([{ id: "g-1", resepItemId: "i-1", jumlah: 2, lewat: "Depo", batchNo: "ADR-1" }]);
  });

  it("dicatat penuh walau stok di Inventory kurang", async () => {
    palsu.keluarkan.mockResolvedValue(new Map([["i-1", [{ batchId: "sb-1", batchNo: "ADR-1", kedaluwarsa: null, jumlah: 1 }]]]));
    await ganti();
    expect(tersimpan().map((b: { jumlah: number }) => b.jumlah)).toEqual([1, 1]);
    expect(tersimpan().map((b: { id?: string }) => b.id)).toEqual(["g-1", undefined]);
  });

  it("bila obatnya sudah diserahkan, troli diisi dari obat pasien tanpa mengurangi stok lagi", async () => {
    palsu.findPerluDiganti.mockResolvedValue(troli({ statusResep: "Selesai" }));
    await ganti();
    expect(palsu.keluarkan).not.toHaveBeenCalled();
    expect(tersimpan()).toMatchObject([{ jumlah: 2, lewat: "Resep" }]);
  });

  it.each([
    ["obatnya dihentikan sebelum diserahkan", { hentiSebelumSerah: true }],
    ["yang dipakai melebihi resepnya", { jumlah: 1 }],
  ])("tetap keluar dari depo bila %s", async (_keadaan, ubahan) => {
    palsu.findPerluDiganti.mockResolvedValue(troli({ statusResep: "Selesai", ...ubahan }));
    await ganti();
    expect(palsu.keluarkan).toHaveBeenCalledOnce();
    expect(tersimpan()).toMatchObject([{ jumlah: 2, lewat: "Depo" }]);
  });

  it("tidak bisa melebihi yang dipakai, dan yang sudah diganti petugas lain ditolak", async () => {
    await expect(ganti({ jumlah: 3 })).rejects.toThrow("tinggal 2");
    palsu.findPerluDiganti.mockResolvedValue(undefined);
    await expect(ganti()).rejects.toThrow("sudah diganti");
    expect(palsu.createPenggantian).not.toHaveBeenCalled();
  });

  it("kiriman ulang tidak mengurangi stok dua kali", async () => {
    palsu.findPenggantian.mockResolvedValue({ id: "g-1", authorUserId: "u-1" });
    await ganti();
    expect(palsu.keluarkan).not.toHaveBeenCalled();
  });
});

describe("narkotika dari troli", () => {
  const batch = [{ batchNo: "MRF-77", kedaluwarsa: "2027-05-31", jumlah: 2 }];
  beforeEach(() => palsu.findPerluDiganti.mockResolvedValue(troli({ kategori: "Narkotika" })));

  it("wajib pendamping dan batch, keduanya tersimpan", async () => {
    await expect(ganti({ batch })).rejects.toThrow("wajib mengonfirmasi penggantian narkotika");
    palsu.terima.mockResolvedValue({ pegawaiId: "p-2", nama: "Ns. Dewi", profesi: "Perawat", bukti: "b-1" });
    await expect(ganti({ buktiPendamping: "bukti" })).rejects.toThrow("harus 2, sekarang 0");
    await ganti({ batch, buktiPendamping: "bukti" });
    expect(tersimpan()).toMatchObject([{ pendamping: "Ns. Dewi", pendampingProfesi: "Perawat", pendampingBukti: "b-1" }]);
  });

  it("satu konfirmasi disimpan sekali walau batch-nya lebih dari satu", async () => {
    palsu.terima.mockResolvedValue({ pegawaiId: "p-2", nama: "Ns. Dewi", profesi: "Perawat", bukti: "b-1" });
    const bagian = (batchNo: string) => ({ batchId: null, batchNo, kedaluwarsa: "2027-05-31", jumlah: 1 });
    palsu.keluarkan.mockResolvedValue(new Map([["i-1", [bagian("A"), bagian("B")]]]));
    await ganti({ batch: [bagian("A"), bagian("B")], buktiPendamping: "bukti" });
    expect(tersimpan().map((b: { pendampingBukti?: string }) => b.pendampingBukti)).toEqual(["b-1", undefined]);
    expect(tersimpan().map((b: { pendamping?: string }) => b.pendamping)).toEqual(["Ns. Dewi", "Ns. Dewi"]);
  });
});
