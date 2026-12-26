import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findByIdWithKunjungan: vi.fn(),
  findKirimanDispensing: vi.fn(),
  transition: vi.fn(),
  createDispensing: vi.fn(),
  petaTroli: vi.fn(),
  createPenggantian: vi.fn(),
  listTerbuka: vi.fn(),
  kunciKunjungan: vi.fn(),
  masukkan: vi.fn(),
  terima: vi.fn(),
  keluarkan: vi.fn(),
  acuan: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/resep/resepDal", () => palsu);
vi.mock("@/lib/dal/resep/troliDal", () => ({
  petaTroli: palsu.petaTroli, createPenggantian: palsu.createPenggantian, listTerbuka: palsu.listTerbuka,
}));
vi.mock("@/lib/dal/kunjunganDal", () => ({ kunci: palsu.kunciKunjungan }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Apt. Lia" }));
vi.mock("@/lib/services/antrean/antreanKunjunganService", () => ({ antreanKunjunganService: { ikutiResep: vi.fn() } }));
vi.mock("@/lib/services/fhir/outboxEnqueue", () => ({ enqueueEncounterSync: vi.fn() }));
vi.mock("@/lib/services/inventory/keluarObatService", () => ({ keluarObatService: { keluarkan: palsu.keluarkan } }));
vi.mock("@/lib/services/inventory/masukObatService", () => ({ masukkanObat: palsu.masukkan }));
vi.mock("@/lib/services/obat/acuanObatService", () => ({ acuanObatService: { peta: palsu.acuan } }));
vi.mock("@/lib/services/petugasKedua/petugasKeduaService", () => ({
  listPetugasKedua: vi.fn(),
  PENDAMPING_NARKOTIKA: { peran: "pendamping" },
  PENERIMA_OBAT: { peran: "penerima" },
  petugasKeduaService: { konfirmasi: vi.fn(), terima: palsu.terima },
  petugasKeduaWajib: (_syarat: object, keperluan: string) => new Error(`wajib mengonfirmasi ${keperluan}`),
}));
vi.mock("./rincianFarmasiService", () => ({ rincianFarmasiService: { rincian: async (id: string) => ({ id }) } }));

import type { Actor } from "@/lib/auth/actor";
import { tujuanTerima } from "@/lib/petugas/tujuanBukti";
import type { FarmasiDispensingInput } from "@/lib/schemas/resep/resep";
import { makePenyerahanResepService } from "./penyerahanResepService";

const APOTEKER = { userId: "u-1", pegawaiId: "p-1" } as unknown as Actor;
const PENDAMPING = { pegawaiId: "p-2", nama: "Ns. Dewi", profesi: "Perawat", bukti: "b-1" };
const PENERIMA = { pegawaiId: "p-3", nama: "Ns. Rina", profesi: "Perawat", bukti: "b-3" };
const PERAWAT = { jenis: "Petugas", bukti: "terima" } as const;
const BATCH = { itemId: "a", batchNo: "MRF-77", kedaluwarsa: "2027-05-31" };

const obat = (id: string, kategori = "Reguler", dihentikanAt: Date | null = null) =>
  ({ id, kodeObat: `OB-${id}`, namaObat: `Obat ${id}`, jumlah: 3, kategori, dihentikanAt });
const resep = (items: object[], { unit = "RawatInap", isObatPulang = false } = {}) => ({
  id: "r-1", kunjunganId: "k-1", status: "Ditelaah", depoKode: "DEPO", isObatPulang, items,
  kunjungan: { unit, ruanganId: "ruang-1", pasien: { nama: "Joko" } },
});

const layanan = makePenyerahanResepService({ clock: { now: () => new Date("2026-12-26T02:00:00Z") } });
const serahkan = (isian: Partial<FarmasiDispensingInput> = {}) =>
  layanan.serahkan("r-1", { edukasi: [], semuaLabelDicetak: true, itemIds: ["a"], penerima: PERAWAT, batch: [], ...isian }, APOTEKER, "d-1");
const tersimpan = () => palsu.createDispensing.mock.calls[0]?.[0];

beforeEach(() => {
  vi.resetAllMocks();
  palsu.transition.mockResolvedValue(1);
  palsu.petaTroli.mockResolvedValue(new Map());
  palsu.keluarkan.mockResolvedValue(new Map());
  palsu.acuan.mockResolvedValue(new Map());
  palsu.terima.mockImplementation(async (_bukti: string, { peran }: { peran: string }) => (peran === "penerima" ? PENERIMA : PENDAMPING));
  palsu.findByIdWithKunjungan.mockResolvedValue(resep([obat("a")]));
});

describe("narkotika dan psikotropika", () => {
  const lengkap = { buktiPendamping: "bukti", narDoubleCheck: true, batch: [{ ...BATCH, jumlah: 3 }] };

  it.each(["Narkotika", "Psikotropika"])("%s ditolak tanpa pendamping, tanpa cek ganda, atau batch yang tidak pas", async (kategori) => {
    palsu.findByIdWithKunjungan.mockResolvedValue(resep([obat("a", kategori)]));
    await expect(serahkan({ ...lengkap, buktiPendamping: undefined })).rejects.toThrow("wajib mengonfirmasi penyerahan narkotika");
    await expect(serahkan({ ...lengkap, narDoubleCheck: undefined })).rejects.toThrow("belum dinyatakan selesai");
    await expect(serahkan({ ...lengkap, batch: [{ ...BATCH, jumlah: 2 }] })).rejects.toThrow("harus 3, sekarang 2");
    await expect(serahkan({ ...lengkap, batch: [{ ...BATCH, kedaluwarsa: "2026-12-01", jumlah: 3 }] })).rejects.toThrow("sudah kedaluwarsa");
    expect(palsu.keluarkan).not.toHaveBeenCalled();
    expect(palsu.createDispensing).not.toHaveBeenCalled();
  });

  it("pendamping, profesinya, dan batch yang diserahkan tersimpan", async () => {
    palsu.findByIdWithKunjungan.mockResolvedValue(resep([obat("a", "Narkotika")]));
    palsu.keluarkan.mockResolvedValue(new Map([["a", [{ batchId: "sb-1", batchNo: "MRF-77", kedaluwarsa: "2027-05-31", jumlah: 3 }]]]));
    await serahkan(lengkap);
    expect(tersimpan()).toMatchObject({
      petugas2Nar: "Ns. Dewi", petugas2NarPegawaiId: "p-2", petugas2NarProfesi: "Perawat", petugas2NarBukti: "b-1",
      batch: [{ resepItemId: "a", batchId: "sb-1", batchNo: "MRF-77", kedaluwarsa: new Date("2027-05-31"), jumlah: 3 }],
    });
  });
});

describe("penerima obat", () => {
  it("obat rawat inap diterima petugas ruangan yang mengonfirmasi sendiri untuk resep ini", async () => {
    await expect(serahkan({ penerima: { jenis: "Pasien" } })).rejects.toThrow("petugas ruangan");
    await serahkan();
    expect(palsu.terima.mock.lastCall).toEqual(["terima", { peran: "penerima" }, tujuanTerima("r-1"), APOTEKER]);
    expect(tersimpan()).toMatchObject({ penerimaJenis: "Petugas", penerimaNama: "Ns. Rina", penerimaPegawaiId: "p-3", penerimaBukti: "b-3" });
    palsu.createDispensing.mockClear();
    palsu.terima.mockRejectedValue(new Error("Konfirmasinya sudah lewat waktu"));
    await expect(serahkan()).rejects.toThrow("lewat waktu");
    expect(palsu.createDispensing).not.toHaveBeenCalled();
  });

  it("obat rawat jalan bisa diterima pasien atau keluarganya", async () => {
    palsu.findByIdWithKunjungan.mockResolvedValue(resep([obat("a")], { unit: "RawatJalan" }));
    await serahkan({ penerima: { jenis: "Keluarga", nama: "Sri", hubungan: "Istri" } });
    expect(tersimpan()).toMatchObject({ penerimaJenis: "Keluarga", penerimaNama: "Sri", penerimaHubungan: "Istri" });
  });
});

describe("obat dengan nama atau kemasan mirip", () => {
  it("wajib dikonfirmasi", async () => {
    palsu.acuan.mockResolvedValue(new Map([["OB-a", { lasa: true }]]));
    await expect(serahkan()).rejects.toThrow("nama atau kemasan mirip");
    await serahkan({ lasaKonfirmasi: true });
    expect(tersimpan()).toMatchObject({ lasaKonfirmasi: true });
  });
});

describe("stok yang keluar", () => {
  const keluar = () => palsu.keluarkan.mock.calls[0]?.[1];

  it("obat yang sudah diganti ke troli tidak keluar dua kali, yang belum diganti ditutup dari obat ini", async () => {
    palsu.petaTroli.mockResolvedValue(new Map([["a", { jumlah: 3, dipakai: 2, diganti: 1, kembali: 0 }]]));
    palsu.listTerbuka.mockResolvedValue([{ resepItemId: "a", tempatId: null, dipakai: 2, diganti: 1 }]);
    await serahkan();
    expect(keluar()).toEqual([{ id: "a", kodeObat: "OB-a", jumlah: 2 }]);
    expect(palsu.createPenggantian.mock.calls[0][0]).toMatchObject([{ resepItemId: "a", jumlah: 1, lewat: "Resep" }]);
    expect(palsu.masukkan).not.toHaveBeenCalled();
  });

  it("troli terdaftar menerima batch yang sama dengan yang diserahkan, dibagi menurut yang dipakai", async () => {
    palsu.petaTroli.mockResolvedValue(new Map([["a", { jumlah: 3, dipakai: 3, diganti: 0, kembali: 0 }]]));
    palsu.listTerbuka.mockResolvedValue([
      { resepItemId: "a", tempatId: "t-1", dipakai: 1, diganti: 0 }, { resepItemId: "a", tempatId: "t-2", dipakai: 2, diganti: 0 },
    ]);
    palsu.keluarkan.mockResolvedValue(new Map([["a", [{ batchId: "sb-1", batchNo: "ADR-1", kedaluwarsa: "2027-05-31", jumlah: 3 }]]]));
    await serahkan();
    expect(palsu.masukkan.mock.calls.map(([masuk]) => [masuk.tempat.id, masuk.jumlah, masuk.sudahMasuk, masuk.asal[0].batchNo])).toEqual([
      ["t-1", 1, 0, "ADR-1"], ["t-2", 2, 1, "ADR-1"],
    ]);
    expect(palsu.createPenggantian.mock.calls[0][0]).toMatchObject([{ tempatId: "t-1", jumlah: 1 }, { tempatId: "t-2", jumlah: 2 }]);
  });

  it("obat yang dihentikan dokter tidak ikut keluar dan tidak meminta cek ganda", async () => {
    palsu.findByIdWithKunjungan.mockResolvedValue(resep([obat("a"), obat("b", "Narkotika", new Date())]));
    await serahkan();
    expect(keluar()).toEqual([{ id: "a", kodeObat: "OB-a", jumlah: 3 }]);
  });

  it("penyerahan ditolak bila layar apoteker masih memuat obat yang dihentikan", async () => {
    palsu.findByIdWithKunjungan.mockResolvedValue(resep([obat("a"), obat("b", "Reguler", new Date())]));
    await expect(serahkan({ itemIds: ["a", "b"] })).rejects.toThrow("Periksa lagi daftar obatnya");
    expect(palsu.keluarkan).not.toHaveBeenCalled();
  });
});
