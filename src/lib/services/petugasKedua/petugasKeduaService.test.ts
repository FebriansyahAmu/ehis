import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findAktif: vi.fn(),
  listAktif: vi.fn(),
  pin: vi.fn(),
}));
vi.mock("@/lib/auth/jwt", () => ({ secret: () => new TextEncoder().encode("rahasia-uji-yang-panjangnya-cukup-32") }));
vi.mock("@/lib/services/pin/pinService", () => ({ pinService: { konfirmasi: palsu.pin } }));
vi.mock("@/lib/dal/petugasKedua/petugasKeduaDal", () => ({ findAktif: palsu.findAktif, listAktif: palsu.listAktif }));
vi.mock("@/lib/services/actorName", () => ({ namaTampilPegawai: (p: { nama: string }) => p.nama }));

import type { Actor } from "@/lib/auth/actor";
import { listPetugasKedua, makePetugasKeduaService, PENDAMPING_NARKOTIKA, VERIFIKATOR_OBAT } from "./petugasKeduaService";

let kini = new Date("2026-12-26T02:00:00Z");
const PERAWAT = { userId: "u-1", pegawaiId: "p-1" } as unknown as Actor;
const LAIN = { userId: "u-3", pegawaiId: "p-3" } as unknown as Actor;
const DEWI = { id: "p-2", nama: "Ns. Dewi", profesi: "Perawat", penugasanRuangan: [] };

const layanan = makePetugasKeduaService({ clock: { now: () => kini } });
const konfirmasi = (pegawaiId = "p-2") => layanan.konfirmasi({ pegawaiId, pin: "482915" }, VERIFIKATOR_OBAT, "dosis-1", PERAWAT);

beforeEach(() => {
  vi.resetAllMocks();
  kini = new Date("2026-12-26T02:00:00Z");
  palsu.findAktif.mockImplementation(async (id: string) => (id === "p-2" ? DEWI : null));
});

describe("konfirmasi petugas kedua", () => {
  it("diterima untuk tindakan, petugas, dan akun yang sama saja", async () => {
    const { bukti, nama } = await konfirmasi();
    expect(nama).toBe("Ns. Dewi");
    await expect(layanan.terima(bukti, VERIFIKATOR_OBAT, "dosis-1", PERAWAT)).resolves.toMatchObject({ pegawaiId: "p-2", nama: "Ns. Dewi" });
    await expect(layanan.terima(bukti, VERIFIKATOR_OBAT, "dosis-2", PERAWAT)).rejects.toThrow("sudah tidak berlaku");
    await expect(layanan.terima(bukti, VERIFIKATOR_OBAT, "dosis-1", LAIN)).rejects.toThrow("sudah tidak berlaku");
    await expect(layanan.terima(`${bukti}x`, VERIFIKATOR_OBAT, "dosis-1", PERAWAT)).rejects.toThrow("sudah tidak berlaku");
  });

  it("berlaku sepuluh menit, dan tiap konfirmasi punya nomor sendiri", async () => {
    const [pertama, kedua] = [await konfirmasi(), await konfirmasi()];
    const nomor = async (b: string) => (await layanan.terima(b, VERIFIKATOR_OBAT, "dosis-1", PERAWAT)).bukti;
    expect(await nomor(pertama.bukti)).not.toBe(await nomor(kedua.bukti));
    kini = new Date("2026-12-26T02:10:01Z");
    await expect(nomor(pertama.bukti)).rejects.toThrow("sudah tidak berlaku");
  });

  it("harus orang lain yang aktif dan punya akun", async () => {
    await expect(konfirmasi("p-1")).rejects.toThrow("orang yang berbeda");
    await expect(konfirmasi("p-9")).rejects.toThrow("tidak ada di daftar petugas aktif");
    expect(palsu.pin).not.toHaveBeenCalled();
  });

  it("tidak terbit tanpa PIN petugas itu sendiri", async () => {
    palsu.pin.mockRejectedValue(new Error("PIN-nya tidak cocok"));
    await expect(konfirmasi()).rejects.toThrow("tidak cocok");
    expect(palsu.pin).toHaveBeenCalledWith("p-2", { pin: "482915", sandi: undefined });
  });
});

describe("daftar pendamping narkotika", () => {
  it("petugas Farmasi di atas, diri sendiri tidak ikut", async () => {
    const petugas = (id: string, profesi: string, pinDiaturAt: Date | null = null) =>
      ({ id, nama: id, profesi, penugasanRuangan: [], user: { pinDiaturAt } });
    palsu.listAktif.mockResolvedValue([petugas("p-1", "Apoteker"), petugas("p-2", "Perawat", kini), petugas("p-4", "Apoteker")]);
    const daftar = await listPetugasKedua(PENDAMPING_NARKOTIKA, PERAWAT, { kode: "DEPO" });
    expect(daftar.map((p) => [p.pegawaiId, p.punyaPin])).toEqual([["p-4", false], ["p-2", true]]);
  });
});
