import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  kunci: vi.fn(),
  hentikanItem: vi.fn(),
  createInstruksi: vi.fn(),
  transition: vi.fn(),
  findById: vi.fn(),
  findResepIdByItem: vi.fn(),
  findInstruksi: vi.fn(),
  konfirmasiInstruksi: vi.fn(),
  dokter: vi.fn(),
  antreFhir: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/resep/resepDal", () => palsu);
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async ({ userId }: { userId: string }) => (userId === "u-1" ? "dr. Sari" : "Ns. Rina") }));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => ({ pastikanDokter: palsu.dokter }));
vi.mock("@/lib/services/fhir/outboxEnqueue", () => ({ enqueueEncounterSync: palsu.antreFhir }));
vi.mock("@/lib/services/obat/batasObatService", () => ({ penilaiBatas: async () => () => null }));
vi.mock("./resepDto", () => ({ toResepDTO: (o: object) => o, toInstruksiDTO: (i: object) => i }));

import type { Actor } from "@/lib/auth/actor";
import type { InstruksiObatInput } from "@/lib/schemas/resep/resep";
import { makeInstruksiObatService } from "./instruksiObatService";

const HARI = 86_400_000;
const KINI = new Date("2026-12-26T02:00:00Z");
const DOKTER = { userId: "u-1", pegawaiId: "p-1", isSuperuser: false, isGlobal: false, roles: ["Dokter"] } as unknown as Actor;
const PERAWAT = { ...DOKTER, userId: "u-2", pegawaiId: "p-2", roles: ["Perawat"] } as unknown as Actor;
const obat = (id: string, ubahan: object = {}) => ({ id, namaObat: `Obat ${id}`, durasiHari: 3, dihentikanAt: null, instruksi: [], ...ubahan });
const resep = (status: string, items = [obat("a"), obat("b")]) => ({
  id: "r-1", kunjunganId: "k-1", status, isObatPulang: false, kunjungan: { unit: "RawatInap" }, items,
  createdAt: new Date(KINI.getTime() - 5 * HARI),
});

const layanan = makeInstruksiObatService({ clock: { now: () => KINI } });
const rujukan = (itemId: string) => ({ id: "k-1", resepId: "r-1", itemId });
const hentikan = (itemId = "a", actor = DOKTER) => layanan.hentikan(rujukan(itemId), { alasan: "EfekSamping", catatan: "mual" }, actor);
const instruksi = () => palsu.createInstruksi.mock.calls[0]?.[0];

beforeEach(() => {
  vi.resetAllMocks();
  palsu.findById.mockResolvedValue({ id: "r-1", items: [] });
  palsu.createInstruksi.mockImplementation(async (d: object) => d);
});

describe("dokter menghentikan obat", () => {
  it("mencatat siapa, kapan, dan alasannya, lalu mengantre ke SATUSEHAT", async () => {
    palsu.kunci.mockResolvedValue(resep("Selesai"));
    await hentikan();
    expect(palsu.hentikanItem).toHaveBeenCalledWith("a", {
      dihentikanAt: KINI,
      dihentikanOleh: "dr. Sari",
      dihentikanUserId: "u-1",
      dihentikanPegawaiId: "p-1",
      alasanHenti: "EfekSamping",
      catatanHenti: "mual",
      hentiSebelumSerah: false,
    }, expect.anything());
    expect(instruksi()).toMatchObject({ jenis: "Henti", sumber: "Langsung", dokter: "dr. Sari", dikonfirmasiAt: KINI });
    expect(palsu.antreFhir).toHaveBeenCalledWith("k-1", "hentiObat", expect.anything());
    expect(palsu.transition).not.toHaveBeenCalled();
  });

  it("resep yang belum diserahkan dibatalkan saat obat terakhirnya dihentikan", async () => {
    palsu.kunci.mockResolvedValue(resep("Ditelaah"));
    await hentikan();
    expect(palsu.hentikanItem.mock.calls[0][1]).toMatchObject({ hentiSebelumSerah: true });
    expect(palsu.transition).not.toHaveBeenCalled();

    palsu.kunci.mockResolvedValue(resep("Ditelaah", [obat("a"), obat("b", { dihentikanAt: KINI })]));
    await hentikan();
    expect(palsu.transition).toHaveBeenCalledWith("r-1", ["Ditelaah"], "Dibatalkan", expect.anything());
  });

  it("kiriman ulang dari dokter yang sama tidak mencatat dua kali", async () => {
    const berhenti = { dihentikanAt: KINI, dihentikanUserId: "u-1", dihentikanOleh: "dr. Sari", alasanHenti: "EfekSamping" };
    palsu.kunci.mockResolvedValue(resep("Selesai", [obat("a", berhenti)]));
    await expect(hentikan()).resolves.toMatchObject({ id: "r-1" });
    expect(palsu.hentikanItem).not.toHaveBeenCalled();

    palsu.kunci.mockResolvedValue(resep("Selesai", [obat("a", { ...berhenti, dihentikanUserId: "u-3", dihentikanOleh: "dr. Budi" })]));
    await expect(hentikan()).rejects.toThrow("sudah dihentikan oleh dr. Budi");
  });

  it("hanya dokter, dan hanya obat di resep kunjungan itu", async () => {
    palsu.kunci.mockResolvedValue(resep("Selesai"));
    await expect(hentikan("a", PERAWAT)).rejects.toThrow("oleh dokter");
    await expect(hentikan("z")).rejects.toThrow("tidak ditemukan");
    palsu.kunci.mockResolvedValue(null);
    await expect(hentikan()).rejects.toThrow("tidak ditemukan");
    palsu.kunci.mockResolvedValue(resep("Dikembalikan"));
    await expect(hentikan()).rejects.toThrow("tidak berlaku");
    expect(palsu.hentikanItem).not.toHaveBeenCalled();
  });
});

describe("dokter melanjutkan obat", () => {
  const lanjutkan = (id?: string) => layanan.lanjutkan(rujukan("a"), { hari: 2 }, DOKTER, id);

  it("yang sudah lewat dihitung dari sekarang, yang belum lewat dari batas lamanya", async () => {
    palsu.kunci.mockResolvedValue(resep("Selesai"));
    await lanjutkan();
    expect(instruksi()).toMatchObject({ jenis: "Lanjut", berlakuSampai: new Date(KINI.getTime() + 2 * HARI) });

    palsu.createInstruksi.mockClear();
    const besok = new Date(KINI.getTime() + HARI);
    palsu.kunci.mockResolvedValue(resep("Selesai", [obat("a", { instruksi: [{ id: "x", jenis: "Lanjut", berlakuSampai: besok }] })]));
    await lanjutkan();
    expect(instruksi()).toMatchObject({ berlakuSampai: new Date(besok.getTime() + 2 * HARI) });
  });

  it("kiriman ulang tidak memperpanjang dua kali", async () => {
    palsu.kunci.mockResolvedValue(resep("Selesai", [obat("a", { instruksi: [{ id: "kirim-1", jenis: "Lanjut", berlakuSampai: KINI }] })]));
    await lanjutkan("kirim-1");
    expect(palsu.createInstruksi).not.toHaveBeenCalled();
  });
});

describe("instruksi lewat telepon", () => {
  const lewatTelepon: InstruksiObatInput = {
    jenis: "Henti", resepItemId: "a", sumber: "Telepon", dokterId: "d-1", dibacaUlang: true, alasan: "Kontraindikasi",
  };

  beforeEach(() => {
    palsu.dokter.mockResolvedValue({ nama: "dr. Budi", pegawaiId: "p-9" });
    palsu.findResepIdByItem.mockResolvedValue("r-1");
    palsu.kunci.mockResolvedValue(resep("Selesai"));
  });

  it("dicatat perawat atas nama dokternya, dan menunggu konfirmasi dokter itu", async () => {
    await layanan.catat("k-1", lewatTelepon, PERAWAT, "kirim-1");
    expect(palsu.hentikanItem.mock.calls[0][1]).toMatchObject({ dihentikanOleh: "dr. Budi", dihentikanUserId: "u-2", dihentikanPegawaiId: "p-9" });
    expect(instruksi()).toMatchObject({
      id: "kirim-1", sumber: "Telepon", dokter: "dr. Budi", pencatat: "Ns. Rina", authorUserId: "u-2", dikonfirmasiAt: null,
    });
  });

  it("hanya dikonfirmasi dokter yang memberi instruksi, sekali saja", async () => {
    const konfirmasi = (actor: Actor) => layanan.konfirmasi({ id: "k-1", instruksiId: "ins-1" }, actor);
    palsu.findInstruksi.mockResolvedValue({ id: "ins-1", dokter: "dr. Budi", dokterPegawaiId: "p-9", dikonfirmasiAt: null });
    await expect(konfirmasi(DOKTER)).rejects.toThrow("hanya bisa dikonfirmasi oleh dr. Budi");
    const budi = { ...DOKTER, userId: "u-9", pegawaiId: "p-9" } as unknown as Actor;
    await konfirmasi(budi);
    expect(palsu.konfirmasiInstruksi).toHaveBeenCalledWith("ins-1", KINI, "u-9");

    palsu.konfirmasiInstruksi.mockClear();
    palsu.findInstruksi.mockResolvedValue({ id: "ins-1", dokter: "dr. Budi", dokterPegawaiId: "p-9", dikonfirmasiAt: KINI });
    await konfirmasi(budi);
    expect(palsu.konfirmasiInstruksi).not.toHaveBeenCalled();
  });
});
