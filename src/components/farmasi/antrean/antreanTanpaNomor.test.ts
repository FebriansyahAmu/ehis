import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ listAntrean: vi.fn() }));
vi.mock("@/lib/api/antrean/antrean", () => ({ listAntrean: palsu.listAntrean }));

import { antreanUji } from "@/lib/antrean/papan/contohUji";
import type { FarmasiOrder } from "../farmasiShared";
import { bolehTanpaNomor, urlResep, urlTelaahTanpaNomor } from "../urlResep";
import { antreanTanpaNomor } from "./antreanTanpaNomor";

const { signal } = new AbortController();
const cari = (isi: Partial<FarmasiOrder> = {}) =>
  antreanTanpaNomor({ kunjunganId: "k-1", unit: "Rawat Jalan", status: "Diterima", ...isi } as FarmasiOrder, signal);
const jawab = (nomorFarmasi: string | null) => {
  const antrean = antreanUji({ id: "a-1", createdAt: "2026-12-24T03:00:00.000Z", status: "MenungguFarmasi", nomorFarmasi });
  palsu.listAntrean.mockResolvedValue({ items: [antrean], cursor: null });
  return antrean;
};

beforeEach(() => vi.resetAllMocks());

describe("antrean tanpa nomor di detail resep", () => {
  it("mengembalikan antrean pasien yang belum mengambil nomor", async () => {
    const antrean = jawab(null);
    expect(await cari()).toEqual(antrean);
    expect(palsu.listAntrean).toHaveBeenCalledWith({ kunjunganId: "k-1", limit: 1 }, signal);
  });

  it("tidak menahan pasien yang sudah bernomor atau tidak punya antrean hari ini", async () => {
    jawab("FA-001");
    expect(await cari()).toBeNull();
    palsu.listAntrean.mockResolvedValue({ items: [], cursor: null });
    expect(await cari()).toBeNull();
  });

  it.each<Partial<FarmasiOrder>>([{ unit: "IGD" }, { unit: "Rawat Inap" }, { status: "Ditelaah" }, { kunjunganId: undefined }])(
    "tidak memeriksa antrean untuk %o",
    async (isi) => {
      expect(await cari(isi)).toBeNull();
      expect(palsu.listAntrean).not.toHaveBeenCalled();
    },
  );

  it("telaah tetap terbuka bila antrean tidak bisa dibaca", async () => {
    palsu.listAntrean.mockRejectedValue(new Error("403"));
    expect(await cari()).toBeNull();
  });
});

describe("tautan telaah", () => {
  it("izin telaah tanpa nomor hanya terbawa di tautan khusus", () => {
    const params = (url: string) => new URL(url, "http://ehis.lokal").searchParams;
    expect(bolehTanpaNomor(params(urlTelaahTanpaNomor("r-1")))).toBe(true);
    expect(bolehTanpaNomor(params(urlResep("r-1")))).toBe(false);
  });
});
