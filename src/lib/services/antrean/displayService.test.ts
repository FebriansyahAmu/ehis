import { beforeEach, describe, expect, it, vi } from "vitest";

const antreanDal = vi.hoisted(() => ({ hitungStatus: vi.fn() }));
const riwayatDal = vi.hoisted(() => ({ listPanggilan: vi.fn(), findPanggilan: vi.fn() }));
vi.mock("@/lib/dal/antrean/antreanDal", () => antreanDal);
vi.mock("@/lib/dal/antrean/riwayatDal", () => riwayatDal);
vi.mock("@/lib/dal/master/jadwalDokterDal", () => ({ listPraktikPoli: () => [] }));
vi.mock("@/lib/services/actorName", () => ({ namaTampilPegawai: () => "" }));

import { fixedClock } from "@/lib/core/clock";
import type { PanggilanEntity } from "@/lib/dal/antrean/riwayatDal";
import { makeDisplayService } from "./displayService";

const KINI = new Date("2026-12-23T02:00:00.000Z");
const layanan = makeDisplayService({ clock: fixedClock(KINI) });

const riwayat = (id: string, antreanId: string, ubah: Partial<PanggilanEntity> = {}): PanggilanEntity => ({
  id,
  aksi: "panggilAdmisi",
  waktu: KINI,
  loket: { nama: "Loket 2" },
  antrean: { id: antreanId, status: "DipanggilAdmisi", awalan: "B", angka: 4, poli: { location: { nama: "Poli Jantung" } } },
  ...ubah,
});

beforeEach(() => {
  vi.resetAllMocks();
  antreanDal.hitungStatus.mockResolvedValue(new Map([["MenungguAdmisi", 3]]));
  riwayatDal.listPanggilan.mockResolvedValue([]);
});

describe("displayService", () => {
  it("satu baris per nomor: panggilan terakhir beserta jumlah panggilannya", async () => {
    riwayatDal.listPanggilan.mockImplementation(async (aksi: string) =>
      aksi === "panggilAdmisi" ? [riwayat("r-3", "a-1"), riwayat("r-2", "a-2"), riwayat("r-1", "a-1")] : [],
    );
    const { panggilan, menunggu } = await layanan.tampil();
    expect(panggilan.map((p) => [p.id, p.panggilanKe])).toEqual([["r-3", 2], ["r-2", 1]]);
    expect(panggilan[0]).toMatchObject({ nomor: "B-04", tahap: "Admisi", tujuan: "Loket 2", poli: "Poli Jantung", masihDipanggil: true });
    expect(menunggu).toEqual({ Admisi: 3, Poli: 0, Farmasi: 0 });
  });

  it("nomor yang sudah dilayani tidak lagi disebut sedang dipanggil", async () => {
    const dilayani = riwayat("r-1", "a-1");
    dilayani.antrean!.status = "DilayaniAdmisi";
    riwayatDal.listPanggilan.mockResolvedValueOnce([dilayani]);
    expect((await layanan.isi()).panggilan[0].masihDipanggil).toBe(false);
  });

  it("panggilan poli diarahkan ke polinya, farmasi ke farmasi", async () => {
    riwayatDal.listPanggilan.mockImplementation(async (aksi: string) => [riwayat(aksi, "a-1", { aksi, loket: null })]);
    const { panggilan } = await layanan.isi();
    expect(panggilan.map((p) => p.tujuan)).toEqual(["Loket pendaftaran", "Poli Jantung", "Farmasi"]);
  });

  it("tidak membawa data pasien ke layar", async () => {
    riwayatDal.findPanggilan.mockResolvedValue(riwayat("r-1", "a-1"));
    expect(Object.keys(await layanan.panggilan("r-1")).sort()).toEqual(
      ["dipanggilAt", "id", "masihDipanggil", "nomor", "panggilanKe", "poli", "tahap", "tujuan"],
    );
  });

  it("panggilan yang bukan milik hari ini tidak ditemukan", async () => {
    riwayatDal.findPanggilan.mockResolvedValue(null);
    await expect(layanan.panggilan("r-9")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
