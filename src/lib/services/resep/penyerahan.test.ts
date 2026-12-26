import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findById: vi.fn(),
  findByIdWithKunjungan: vi.fn(),
  findKirimanDispensing: vi.fn(),
  transition: vi.fn(),
  createDispensing: vi.fn(),
  cancel: vi.fn(),
  petugas: vi.fn(),
  keluarStok: vi.fn(),
  itemDiberikan: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/resep/resepDal", () => palsu);
vi.mock("@/lib/dal/mar/marDal", () => ({ itemDiberikan: palsu.itemDiberikan }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: async () => ({ id: "k-1", unit: "RawatInap" }), kunci: async () => {} }));
vi.mock("@/lib/dal/petugasKedua/petugasKeduaDal", () => ({ findAktif: palsu.petugas, listAktif: vi.fn() }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Apt. Lia", namaTampilPegawai: (p: { nama: string }) => p.nama }));
vi.mock("@/lib/services/tarif/katalogOrderService", () => ({ katalogOrderService: {} }));
vi.mock("@/lib/services/inventory/dispenseService", () => ({ dispenseService: { dispenseOut: palsu.keluarStok } }));
vi.mock("@/lib/services/fhir/outboxEnqueue", () => ({ enqueueEncounterSync: vi.fn() }));
vi.mock("@/lib/services/antrean/antreanKunjunganService", () => ({ antreanKunjunganService: { ikutiResep: vi.fn() } }));
vi.mock("./resepDto", () => ({ toResepDTO: (o: object) => o, toResepFarmasiDTO: (o: object) => o }));

import type { Actor } from "@/lib/auth/actor";
import type { FarmasiDispensingInput } from "@/lib/schemas/resep/resep";
import { makeResepService } from "./resepService";

const APOTEKER = { userId: "u-1", pegawaiId: "p-1" } as unknown as Actor;
const obat = (id: string, kategori = "Reguler", dihentikanAt: Date | null = null) => ({ id, kodeObat: `OB-${id}`, jumlah: 3, kategori, dihentikanAt });
const resep = (items: object[], status = "Ditelaah") => ({ id: "r-1", kunjunganId: "k-1", status, depoKode: "DEPO", items });

const layanan = makeResepService();
const serahkan = (isian: Partial<FarmasiDispensingInput>) =>
  layanan.dispensing("r-1", { edukasi: [], semuaLabelDicetak: true, itemIds: ["a"], ...isian }, APOTEKER, "d-1");

beforeEach(() => {
  vi.resetAllMocks();
  palsu.transition.mockResolvedValue(1);
  palsu.cancel.mockResolvedValue(1);
  palsu.findByIdWithKunjungan.mockResolvedValue({ id: "r-1" });
  palsu.petugas.mockImplementation(async (id: string) => (id === "p-2" ? { id, nama: "Apt. Budi" } : null));
});

describe("penyerahan narkotika dan psikotropika", () => {
  it.each(["Narkotika", "Psikotropika"])("%s ditolak tanpa petugas kedua atau tanpa cek ganda", async (kategori) => {
    palsu.findById.mockResolvedValue(resep([obat("a", kategori)]));
    await expect(serahkan({ narDoubleCheck: true })).rejects.toThrow("wajib dipilih");
    await expect(serahkan({ petugas2NarId: "p-2" })).rejects.toThrow("belum dinyatakan selesai");
    expect(palsu.createDispensing).not.toHaveBeenCalled();
  });

  it("petugas kedua harus orang lain, namanya diambil server", async () => {
    palsu.findById.mockResolvedValue(resep([obat("a", "Narkotika")]));
    await expect(serahkan({ petugas2NarId: "p-1", narDoubleCheck: true })).rejects.toThrow("orang yang berbeda");
    await serahkan({ petugas2NarId: "p-2", narDoubleCheck: true });
    expect(palsu.createDispensing.mock.calls[0][0]).toMatchObject({ petugas2Nar: "Apt. Budi", petugas2NarPegawaiId: "p-2", narDoubleCheck: true });
  });

  it("obat biasa tidak memerlukan petugas kedua", async () => {
    palsu.findById.mockResolvedValue(resep([obat("a")]));
    await serahkan({});
    expect(palsu.createDispensing.mock.calls[0][0]).toMatchObject({ petugas2Nar: null, petugas2NarPegawaiId: null });
  });
});

describe("obat yang dihentikan dokter saat Farmasi menyiapkannya", () => {
  const items = [obat("a"), obat("b", "Narkotika", new Date())];

  it("tidak ikut diserahkan, tidak mengurangi stok, dan tidak meminta cek ganda", async () => {
    palsu.findById.mockResolvedValue(resep(items));
    await serahkan({ itemIds: ["a"] });
    expect(palsu.keluarStok.mock.calls[0][0].lines).toEqual([{ itemJenis: "Obat", kode: "OB-a", qty: 3 }]);
  });

  it("penyerahan ditolak bila layar apoteker masih memuat obat itu", async () => {
    palsu.findById.mockResolvedValue(resep(items));
    await expect(serahkan({ itemIds: ["a", "b"] })).rejects.toThrow("Periksa lagi daftar obatnya");
    expect(palsu.keluarStok).not.toHaveBeenCalled();
  });
});

describe("membatalkan resep", () => {
  it("ditolak bila salah satu obatnya sudah diberikan ke pasien", async () => {
    palsu.findById.mockResolvedValue(resep([obat("a")], "Menunggu"));
    palsu.itemDiberikan.mockResolvedValue(new Set(["a"]));
    await expect(layanan.cancel("k-1", "r-1", APOTEKER)).rejects.toThrow("sudah diberikan ke pasien");
    expect(palsu.cancel).not.toHaveBeenCalled();
    palsu.itemDiberikan.mockResolvedValue(new Set(["obat-lain"]));
    await layanan.cancel("k-1", "r-1", APOTEKER);
    expect(palsu.cancel).toHaveBeenCalledOnce();
  });

  it("resep yang dikembalikan Farmasi tetap bisa dibatalkan walau satu dosisnya sudah diberikan", async () => {
    palsu.findById.mockResolvedValue(resep([obat("a")], "Dikembalikan"));
    palsu.itemDiberikan.mockResolvedValue(new Set(["a"]));
    await layanan.cancel("k-1", "r-1", APOTEKER);
    expect(palsu.cancel).toHaveBeenCalledOnce();
  });
});
