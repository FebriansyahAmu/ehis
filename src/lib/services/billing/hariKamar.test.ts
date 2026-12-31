import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  listTautan: vi.fn<(ids: string[]) => Promise<object[]>>(async () => []),
  listKunjunganKamar: vi.fn<(ids: string[]) => Promise<object[]>>(async () => []),
  listSelesaiByKunjunganIds: vi.fn<(ids: string[]) => Promise<object[]>>(async () => []),
  listAkhirBedIgd: vi.fn<(ids: string[]) => Promise<Map<string, Date>>>(async () => new Map()),
}));
vi.mock("@/lib/dal/bedAllocationDal", () => palsu);
vi.mock("@/lib/dal/spri/spriDal", () => palsu);
vi.mock("@/lib/dal/billing/billingReadDal", () => palsu);
vi.mock("@/lib/dal/mutasiDal", () => palsu);

import { muatHariKamar } from "./hariKamar";

const jam = (s: string) => new Date(`${s}+08:00`);
const IGD = { id: "igd", unit: "IGD", waktuKunjungan: jam("2026-12-01T20:00"), selesaiAt: jam("2026-12-03T10:00"), kelas: null };
const RI = { id: "ri", unit: "RawatInap", waktuKunjungan: jam("2026-12-03T09:00"), selesaiAt: jam("2026-12-05T11:00"), kelas: "Kelas_2" };
const KE_ICU = { kunjunganId: "igd", selesaiAt: jam("2026-12-01T22:00"), dariKelas: null, keKelas: "ICU" };
const kelas = (hasil: Awaited<ReturnType<typeof muatHariKamar>>, id: string) => (hasil.get(id) ?? []).map((h) => h.kelas);

beforeEach(() => {
  vi.stubEnv("RS_TIMEZONE", "Asia/Makassar");
  vi.clearAllMocks();
  palsu.listTautan.mockResolvedValue([{ kunjunganId: "igd", riKunjunganId: "ri", status: "Dikonsumsi" }]);
  palsu.listSelesaiByKunjunganIds.mockResolvedValue([KE_ICU]);
});

describe("muatHariKamar", () => {
  it("rincian satu kunjungan sama dengan daftar banyak kunjungan", async () => {
    palsu.listKunjunganKamar.mockImplementation(async (ids) => [IGD, RI].filter((k) => ids.includes(k.id)));
    const daftar = await muatHariKamar([IGD, RI]);
    expect(kelas(daftar, "igd")).toEqual(["ICU", "ICU"]);
    expect(kelas(daftar, "ri")).toEqual(["Kelas_2", "Kelas_2"]);
    expect(palsu.listKunjunganKamar).toHaveBeenLastCalledWith([]);
    expect((await muatHariKamar([IGD])).get("igd")).toEqual(daftar.get("igd"));
    expect((await muatHariKamar([RI])).get("ri")).toEqual(daftar.get("ri"));
  });

  it("rawat inap yang dibatalkan tidak memotong hari IGD-nya", async () => {
    palsu.listTautan.mockResolvedValue([{ kunjunganId: "igd", riKunjunganId: null, status: "Terbit" }]);
    expect(kelas(await muatHariKamar([IGD]), "igd")).toEqual(["ICU", "ICU"]);
  });

  it("hari ICU tetap dihitung selama bednya dipegang, walau admisinya lebih dari sehari sesudah IGD selesai", async () => {
    const lambat = { ...RI, waktuKunjungan: jam("2026-12-05T10:00"), selesaiAt: jam("2026-12-06T11:00") };
    expect(kelas(await muatHariKamar([IGD, lambat]), "igd")).toEqual(["ICU", "ICU"]);
    palsu.listAkhirBedIgd.mockResolvedValue(new Map([["igd", jam("2026-12-05T10:00")]]));
    expect(kelas(await muatHariKamar([IGD, lambat]), "igd")).toEqual(["ICU", "ICU", "ICU", "ICU"]);
    palsu.listAkhirBedIgd.mockResolvedValue(new Map());
  });

  it("rawat jalan tidak menjalankan permintaan apa pun", async () => {
    await expect(muatHariKamar([{ ...IGD, unit: "RawatJalan" }])).resolves.toEqual(new Map());
    expect(palsu.listTautan).not.toHaveBeenCalled();
  });
});
