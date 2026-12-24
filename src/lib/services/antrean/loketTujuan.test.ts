import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ hitungDiLoket: vi.fn(), listCalonLoket: vi.fn(), listLoketDibuka: vi.fn() }));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({ hitungDiLoket: palsu.hitungDiLoket }));
vi.mock("@/lib/dal/antrean/pengaturanDal", () => ({ listCalonLoket: palsu.listCalonLoket }));
vi.mock("@/lib/dal/antrean/sesiLoketDal", () => ({ listLoketDibuka: palsu.listLoketDibuka }));

import type { Tx } from "@/lib/db/prisma";
import { cariLoket, type PermintaanLoket } from "./loketTujuan";

const TX = {} as Tx;
const PERMINTAAN: PermintaanLoket = {
  jenisPasien: "Lama",
  kelompok: "BPJS",
  poliId: null,
  tanggal: "2026-12-23",
  kini: new Date("2026-12-23T02:00:00.000Z"),
};
const loket = (id: string, huruf: string) => ({ id, huruf, pos: { kelompokPasienBaru: [], poli: [] } });

beforeEach(() => {
  vi.resetAllMocks();
  palsu.listCalonLoket.mockResolvedValue([loket("l-1", "A"), loket("l-2", "B")]);
  palsu.hitungDiLoket.mockResolvedValue(new Map([["l-1", 4], ["l-2", 1]]));
  palsu.listLoketDibuka.mockResolvedValue(new Set());
});

describe("cariLoket", () => {
  it("memilih loket yang antreannya paling pendek", async () => {
    await expect(cariLoket(PERMINTAAN, TX)).resolves.toMatchObject({ id: "l-2", huruf: "B" });
    expect(palsu.listCalonLoket).toHaveBeenCalledWith(TX);
    expect(palsu.hitungDiLoket).toHaveBeenCalledWith(new Date("2026-12-23T00:00:00.000Z"), TX);
  });

  it("loket yang sedang dibuka didahulukan", async () => {
    palsu.listLoketDibuka.mockResolvedValue(new Set(["l-1"]));
    await expect(cariLoket(PERMINTAAN, TX)).resolves.toMatchObject({ id: "l-1" });
    expect(palsu.listLoketDibuka).toHaveBeenCalledWith("Lama", new Date("2026-12-22T17:00:00.000Z"), TX);
  });

  it("tanpa loket penerima nomor hasilnya kosong", async () => {
    palsu.listCalonLoket.mockResolvedValue([]);
    await expect(cariLoket(PERMINTAAN, TX)).resolves.toBeNull();
    expect(palsu.hitungDiLoket).not.toHaveBeenCalled();
  });
});
