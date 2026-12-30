import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ findLocation: vi.fn<(id: string) => Promise<object | null>>() }));
vi.mock("@/lib/dal/ruanganDal", () => palsu);

import { tempatRawat } from "./tempatRawat";

const ruangan = (isi: object = {}) => ({ nama: "NICU", locationType: "NICU", kelas: null, active: true, beds: [{ id: "bed-1" }], ...isi });
const inap = { unit: "RawatInap", ruanganId: "r-1", bedId: "bed-1", kelas: "VIP" } as const;

beforeEach(() => palsu.findLocation.mockResolvedValue(ruangan()));

describe("tempat rawat saat mendaftar", () => {
  it("kelas kamar dan area ditentukan ruangannya, bukan kiriman layar", async () => {
    await expect(tempatRawat(inap)).resolves.toEqual({ areaRawat: "Intensif", kelas: "NICU" });
    palsu.findLocation.mockResolvedValue(ruangan({ locationType: "Rawat_Inap", kelas: "Kelas_1" }));
    await expect(tempatRawat(inap)).resolves.toEqual({ areaRawat: "RawatInap", kelas: "Kelas_1" });
  });

  it.each([
    ["ruangan tidak ada", null, "tidak ditemukan"],
    ["ruangan nonaktif", ruangan({ active: false }), "tidak aktif"],
    ["bukan ruang rawat", ruangan({ nama: "Poli Anak", locationType: "Rawat_Jalan" }), "bukan ruang rawat inap"],
    ["bed milik ruangan lain", ruangan({ beds: [] }), "bukan bagian dari NICU"],
  ])("%s ditolak", async (_nama, lokasi, pesan) => {
    palsu.findLocation.mockResolvedValue(lokasi);
    await expect(tempatRawat(inap)).rejects.toMatchObject({ code: "VALIDATION", message: expect.stringContaining(pesan) });
  });

  it("bed tanpa ruangan ditolak, IGD dan rawat jalan tidak berkelas", async () => {
    await expect(tempatRawat({ ...inap, ruanganId: undefined })).rejects.toMatchObject({ code: "VALIDATION" });
    palsu.findLocation.mockResolvedValue(ruangan({ locationType: "IGD" }));
    await expect(tempatRawat({ unit: "IGD", ruanganId: "r-1", bedId: undefined, kelas: undefined })).resolves.toEqual({ areaRawat: "IGD" });
    await expect(tempatRawat({ unit: "RawatJalan", ruanganId: undefined, bedId: undefined, kelas: undefined })).resolves.toEqual({ areaRawat: "RawatJalan" });
  });
});
