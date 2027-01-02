import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ terapi: vi.fn(), perTerapi: vi.fn(), tanpaAsal: vi.fn() }));
vi.mock("@/lib/dal/intensif/terapiMasukDal", () => ({ listTerapiMasuk: palsu.terapi }));
vi.mock("@/lib/dal/intakeOutput/intakeOutputDal", () => ({ terakhirPerTerapi: palsu.perTerapi, terakhirTanpaAsal: palsu.tanpaAsal }));
vi.mock("@/lib/services/mar/obatInfus", () => ({ obatTanpaVolume: async () => [] }));

import { muatCairanBerjalan } from "./cairanBerjalan";

const jam = (pukul: string) => new Date(`2027-01-02T${pukul}:00Z`);
const infus = (id: string, mulai: string, jenis = "Cairan") => ({
  id, jenis, instruksi: { cairan: "NaCl_09", komponen: "PRC", mlPerJam: 100 }, catatan: [{ jenis: "Mulai", waktu: jam(mulai), data: null }],
});
const berjalan = async () => (await muatCairanBerjalan(["k"], jam("12:00"))).terapi.map(({ id, hingga, manualPada }) => ({ id, hingga, manualPada }));

beforeEach(() => {
  palsu.terapi.mockResolvedValue([infus("a", "08:00"), infus("b", "08:00")]);
  palsu.perTerapi.mockResolvedValue(new Map());
  palsu.tanpaAsal.mockResolvedValue(new Map([["IV", jam("10:00")]]));
});

describe("sampai jam berapa infus sudah dicatat", () => {
  const PUKUL_10 = jam("10:00").toISOString();

  it("volume yang diketik tanpa nama infus dihitung milik satu-satunya infus", async () => {
    palsu.terapi.mockResolvedValue([infus("a", "08:00"), infus("darah", "08:00", "Transfusi")]);
    expect(await berjalan()).toEqual([{ id: "a", hingga: PUKUL_10, manualPada: null }, { id: "darah", hingga: null, manualPada: null }]);
  });

  it("dengan dua infus, keduanya tetap dihitung dari awal dan perawat diminta memeriksa", async () => {
    expect(await berjalan()).toEqual(["a", "b"].map((id) => ({ id, hingga: null, manualPada: PUKUL_10 })));
  });

  it("infus yang punya catatan sendiri tidak ikut menebak", async () => {
    palsu.perTerapi.mockResolvedValue(new Map([["a", jam("11:00")]]));
    expect(await berjalan()).toEqual([{ id: "a", hingga: jam("11:00").toISOString(), manualPada: null }, { id: "b", hingga: PUKUL_10, manualPada: null }]);
  });

  it("yang diketik sebelum infusnya dimulai tidak dihitung", async () => {
    palsu.terapi.mockResolvedValue([infus("a", "08:00"), infus("b", "11:00")]);
    expect(await berjalan()).toEqual([{ id: "a", hingga: PUKUL_10, manualPada: null }, { id: "b", hingga: null, manualPada: null }]);
  });
});
