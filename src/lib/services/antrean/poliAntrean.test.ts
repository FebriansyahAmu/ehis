import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findPoliByLokasi: vi.fn(),
  findPoliklinik: vi.fn(),
  listKodePoli: vi.fn(),
  createPoliBilaBelum: vi.fn(),
}));
vi.mock("@/lib/dal/antrean/pengaturanDal", () => palsu);

import type { Tx } from "@/lib/db/prisma";
import { poliUntukLokasi } from "./poliAntrean";

const TX = {} as Tx;
const cari = () => poliUntukLokasi({ locationId: "ruang-1", nama: "Poli Bedah" }, TX);
const kodeDibuat = () => palsu.createPoliBilaBelum.mock.calls.map(([d]) => d);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.findPoliByLokasi.mockResolvedValue(null);
  palsu.findPoliklinik.mockResolvedValue({ id: "ruang-1", nama: "Poli Bedah" });
  palsu.listKodePoli.mockResolvedValue([]);
});

describe("poli antrean untuk ruangan tujuan", () => {
  it("poli yang sudah diatur dipakai apa adanya", async () => {
    palsu.findPoliByLokasi.mockResolvedValue({ id: "poli-1", kode: "BDH" });
    await expect(cari()).resolves.toMatchObject({ kode: "BDH" });
    expect(kodeDibuat()).toEqual([]);
  });

  it("poli yang belum diatur dibuatkan kode dan tidak langsung tampil di anjungan", async () => {
    palsu.findPoliByLokasi.mockResolvedValueOnce(null).mockResolvedValue({ id: "poli-1", kode: "BED" });
    await expect(cari()).resolves.toMatchObject({ kode: "BED" });
    expect(kodeDibuat()).toEqual([{ locationId: "ruang-1", kode: "BED", aktif: false }]);
  });

  it("kode yang baru saja dipakai poli lain diganti", async () => {
    palsu.findPoliByLokasi
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ id: "poli-1", kode: "BEA" });
    await cari();
    expect(kodeDibuat().map((d) => d.kode)).toEqual(["BED", "BEA"]);
  });

  it("ruangan yang bukan poliklinik tidak dibuatkan apa pun", async () => {
    palsu.findPoliklinik.mockResolvedValue(null);
    await expect(cari()).resolves.toBeNull();
    expect(kodeDibuat()).toEqual([]);
  });
});
