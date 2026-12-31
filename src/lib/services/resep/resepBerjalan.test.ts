import { beforeEach, describe, expect, it, vi } from "vitest";

const listByKunjungan = vi.hoisted(() => vi.fn());
vi.mock("@/lib/dal/resep/resepDal", () => ({ listByKunjungan }));
vi.mock("@/lib/services/obat/batasObatService", () => ({ penilaiBatas: async () => ({ batasUji }: { batasUji: unknown }) => batasUji ?? null }));

import { belumBerhentiOtomatis, belumLewat, resepBerjalan } from "./resepBerjalan";

const KINI = new Date("2027-01-01T04:00:00.000Z");
const LEWAT = new Date("2027-01-01T03:00:00.000Z");
const item = (id: string, isi: object = {}) => ({ id, kodeObat: id, dihentikanAt: null, ...isi });
const resep = (id: string, items: object[], isi: object = {}) => ({ id, status: "Selesai", isObatPulang: false, createdAt: LEWAT, items, ...isi });

const milik = async (masihDipakai: ReturnType<typeof belumLewat>) =>
  (await resepBerjalan("k-1", masihDipakai)).resep.map(({ id, items }) => [id, items.map((i) => i.id)]);

beforeEach(() => listByKunjungan.mockReset());

describe("obat yang masih berjalan", () => {
  it("melewati resep batal, obat pulang, dan obat yang sudah dihentikan", async () => {
    listByKunjungan.mockResolvedValue([
      resep("r1", [item("a"), item("b", { dihentikanAt: LEWAT })]),
      resep("r2", [item("c")], { status: "Dibatalkan" }),
      resep("r3", [item("d")], { isObatPulang: true }),
      resep("r4", [item("e", { dihentikanAt: LEWAT })]),
    ]);
    expect(await milik(belumLewat(KINI))).toEqual([["r1", ["a"]]]);
  });

  it("obat yang lewat durasinya tetap berjalan di rawat inap, kecuali berhenti otomatis", async () => {
    listByKunjungan.mockResolvedValue([resep("r1", [
      item("biasa", { batasUji: { sampai: LEWAT, otomatis: false } }),
      item("otomatis", { batasUji: { sampai: LEWAT, otomatis: true } }),
    ])]);
    expect(await milik(belumLewat(KINI))).toEqual([]);
    expect(await milik(belumBerhentiOtomatis(KINI))).toEqual([["r1", ["biasa"]]]);
  });
});
