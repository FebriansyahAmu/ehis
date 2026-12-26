import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findById: vi.fn(),
  cancel: vi.fn(),
  create: vi.fn(),
  listByKunjungan: vi.fn(),
  kunci: vi.fn(),
  hentikanItem: vi.fn(),
  createInstruksi: vi.fn(),
  transition: vi.fn(),
  itemDiberikan: vi.fn(),
  depo: vi.fn(),
  acuan: vi.fn(),
  kebijakan: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/resep/resepDal", () => palsu);
vi.mock("@/lib/dal/mar/marDal", () => ({ itemDiberikan: palsu.itemDiberikan }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: async () => ({ id: "k-1", unit: "RawatInap" }), kunci: async () => {} }));
vi.mock("@/lib/dal/ruanganDal", () => ({ findLokasiAktif: palsu.depo }));
vi.mock("@/lib/dal/master/rsProfilDal", () => ({ obatBerhentiOtomatis: palsu.kebijakan }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "dr. Sari" }));
vi.mock("@/lib/services/tarif/katalogOrderService", () => ({ katalogOrderService: { obat: async () => () => null } }));
vi.mock("@/lib/services/obat/acuanObatService", () => ({ acuanObatService: { peta: palsu.acuan } }));
vi.mock("@/lib/services/fhir/outboxEnqueue", () => ({ enqueueEncounterSync: vi.fn() }));
vi.mock("@/lib/services/antrean/antreanKunjunganService", () => ({ antreanKunjunganService: { ikutiResep: vi.fn() } }));
vi.mock("./resepDto", () => ({ toResepDTO: (o: object) => o }));

import type { Actor } from "@/lib/auth/actor";
import { AppError } from "@/lib/errors/appError";
import { ResepOrderInput } from "@/lib/schemas/resep/resep";
import { makeResepService } from "./resepService";

const DOKTER = { userId: "u-1", pegawaiId: "p-1", isSuperuser: false, isGlobal: false, roles: ["Dokter"] } as unknown as Actor;
const KINI = new Date("2026-12-26T02:00:00Z");
const HARI = 86_400_000;
const OBAT = "00000000-0000-4000-8000-00000000000a";
const obat = (ubahan: object = {}) => ({
  id: OBAT, kodeObat: "OB-1", namaObat: "Amlodipin", kategori: "Reguler", isHAM: false, durasiHari: 5,
  dosis: "5 mg", signa: "1×1", dihentikanAt: null, instruksi: [], ...ubahan,
});
const resep = (status: string, ubahan: object = {}, umurHari = 1) => ({
  id: "r-0", kunjunganId: "k-1", status, isObatPulang: false, penulis: "dr. Budi", kunjungan: { unit: "RawatInap" },
  createdAt: new Date(KINI.getTime() - umurHari * HARI), items: [obat(ubahan)],
});
const layanan = makeResepService({ clock: { now: () => KINI } });

beforeEach(() => {
  vi.resetAllMocks();
  palsu.depo.mockResolvedValue({ kode: "DEPO-RI", nama: "Depo RI" });
  palsu.acuan.mockResolvedValue(new Map());
  palsu.cancel.mockResolvedValue(1);
  palsu.create.mockImplementation(async (d: object) => d);
  palsu.listByKunjungan.mockResolvedValue([resep("Selesai")]);
});

describe("membatalkan resep", () => {
  const batalkan = () => layanan.cancel("k-1", "r-0", DOKTER);

  it("ditolak bila salah satu obatnya sudah diberikan ke pasien", async () => {
    palsu.findById.mockResolvedValue(resep("Menunggu"));
    palsu.itemDiberikan.mockResolvedValue(new Set([OBAT]));
    await expect(batalkan()).rejects.toThrow("sudah diberikan ke pasien");
    expect(palsu.cancel).not.toHaveBeenCalled();
    palsu.itemDiberikan.mockResolvedValue(new Set(["obat-lain"]));
    await batalkan();
    expect(palsu.cancel).toHaveBeenCalledOnce();
  });

  it("resep yang dikembalikan Farmasi tetap bisa dibatalkan walau satu dosisnya sudah diberikan", async () => {
    palsu.findById.mockResolvedValue(resep("Dikembalikan"));
    palsu.itemDiberikan.mockResolvedValue(new Set([OBAT]));
    await batalkan();
    expect(palsu.cancel).toHaveBeenCalledOnce();
  });
});

const pesan = (ubahan: object = {}) => layanan.create("k-1", ResepOrderInput.parse({
  depoKode: "DEPO-RI", items: [{ kodeObat: "OB-1", namaObat: "Amlodipin", jumlah: 5 }], ...ubahan,
}), DOKTER);

describe("depo tujuan", () => {
  it("nama depo diambil dari data ruangan, bukan dari kiriman", async () => {
    await pesan({ isObatPulang: true, depoNama: "Depo Karangan" });
    expect(palsu.depo).toHaveBeenCalledWith("DEPO-RI", "Farmasi");
    expect(palsu.create.mock.calls[0][0]).toMatchObject({ depoKode: "DEPO-RI", depoNama: "Depo RI" });
  });

  it("depo yang tidak ada atau tidak aktif ditolak sebelum resep disimpan", async () => {
    palsu.depo.mockResolvedValue(null);
    await expect(pesan({ isObatPulang: true })).rejects.toThrow("tidak ada atau sedang tidak aktif");
    expect(palsu.create).not.toHaveBeenCalled();
  });
});

describe("obat yang sama masih berjalan", () => {

  it("ditanyakan dulu, dan jawabannya menyebut obat yang mana", async () => {
    const galat = await pesan().catch((e: unknown) => e);
    expect(galat).toBeInstanceOf(AppError);
    expect(galat).toMatchObject({ httpStatus: 409, details: { ganda: [{ itemId: OBAT, namaObat: "Amlodipin", penulis: "dr. Budi" }] } });
    expect(palsu.create).not.toHaveBeenCalled();
  });

  it("memilih ganti menghentikan yang lama, memilih keduanya membiarkannya", async () => {
    palsu.kunci.mockResolvedValue(resep("Selesai"));
    await pesan({ ganda: [{ itemId: OBAT, pilihan: "Ganti" }] });
    expect(palsu.hentikanItem.mock.calls[0]).toMatchObject([OBAT, { alasanHenti: "GantiObat", dihentikanOleh: "dr. Sari" }, {}]);
    expect(palsu.create).toHaveBeenCalledOnce();

    palsu.hentikanItem.mockClear();
    await pesan({ ganda: [{ itemId: OBAT, pilihan: "Keduanya" }] });
    expect(palsu.hentikanItem).not.toHaveBeenCalled();
  });

  it("tidak ditanyakan untuk obat pulang, atau obat lama yang sudah berhenti otomatis", async () => {
    await expect(pesan({ isObatPulang: true })).resolves.toBeDefined();
    palsu.acuan.mockResolvedValue(new Map([["OB-1", { kelompok: "Antibiotik" }]]));
    palsu.listByKunjungan.mockResolvedValue([resep("Selesai", {}, 6)]);
    await expect(pesan()).resolves.toBeDefined();
    palsu.acuan.mockResolvedValue(new Map());
    await expect(pesan()).rejects.toThrow("masih berjalan");
  });
});
