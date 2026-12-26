import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  kunci: vi.fn(),
  hentikanItem: vi.fn(),
  transition: vi.fn(),
  findById: vi.fn(),
  antreFhir: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/resep/resepDal", () => palsu);
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "dr. Sari" }));
vi.mock("@/lib/services/fhir/outboxEnqueue", () => ({ enqueueEncounterSync: palsu.antreFhir }));
vi.mock("./resepDto", () => ({ toResepDTO: (o: object) => o }));

import type { Actor } from "@/lib/auth/actor";
import { makeHentiObatService } from "./hentiObatService";

const KINI = new Date("2026-12-26T02:00:00Z");
const DOKTER = { userId: "u-1", pegawaiId: "p-1", isSuperuser: false, isGlobal: false, roles: ["Dokter"] } as unknown as Actor;
const PERAWAT = { ...DOKTER, roles: ["Perawat"] } as unknown as Actor;
const obat = (id: string, henti: object = {}) => ({ id, namaObat: `Obat ${id}`, dihentikanAt: null, ...henti });
const resep = (status: string, items = [obat("a"), obat("b")]) =>
  ({ id: "r-1", status, isObatPulang: false, kunjungan: { unit: "RawatInap" }, items });

const layanan = makeHentiObatService({ clock: { now: () => KINI } });
const hentikan = (itemId = "a", actor = DOKTER) =>
  layanan.hentikan({ id: "k-1", resepId: "r-1", itemId }, { alasan: "EfekSamping", catatan: "mual" }, actor);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.findById.mockResolvedValue({ id: "r-1" });
});

describe("hentikan", () => {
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

    palsu.kunci.mockResolvedValue(resep("Selesai", [obat("a", { ...berhenti, dihentikanUserId: "u-2", dihentikanOleh: "dr. Budi" })]));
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
