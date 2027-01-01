import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";

const listPindahan = vi.hoisted(() => vi.fn());
vi.mock("@/lib/dal/intensif/papanDal", () => ({ listPindahan }));
vi.mock("@/lib/services/dokterKunjungan/namaDpjp", () => ({ muatNamaDpjp: async () => (id: string | null) => (id ? `dr. ${id}` : null) }));

import { pindahanService } from "./pindahanService";

const petugas = (careUnits: string[], areaKerja: string[]) =>
  ({ pegawaiId: "p-1", isSuperuser: false, isGlobal: false, permissions: new Set(), careUnits, areaKerja }) as unknown as Actor;
const BANGSAL = petugas(["RawatInap"], ["RawatInap"]);

const pindahan = (id: string, isi: object = {}, kunjungan: object = {}) => ({
  id: `m-${id}`, dariRuanganNama: "ICU Lantai 2", dariKelas: "ICU", keKelas: "Kelas_2", keRuanganNama: "Melati", keBedKode: "M-3",
  diajukanAt: new Date("2027-01-01T02:00:00.000Z"), alasan: "Kondisi membaik", lembarDiisiAt: null,
  kunjungan: { id, unit: "RawatInap", areaRawat: "Intensif", dpjpId: "Budi", pasien: { nama: id, noRm: `RM-${id}`, gender: "L", tanggalLahir: null }, ...kunjungan }, ...isi,
});

beforeEach(() => listPindahan.mockReset());

describe("pindahan dari ruangan intensif", () => {
  it("menampilkan asal, bed tujuan, dan lembar transfernya tanpa isi rekam medis", async () => {
    listPindahan.mockResolvedValue([pindahan("Joko", { lembarDiisiAt: new Date("2027-01-01T02:30:00.000Z") })]);
    const [joko] = await pindahanService.daftar(BANGSAL);
    expect(joko).toMatchObject({
      kunjunganId: "Joko", mutasiId: "m-Joko", dari: "ICU Lantai 2", ke: "Melati", bedKode: "M-3", sejakAt: "2027-01-01T02:00:00.000Z", dpjpNama: "dr. Budi", lembarTerisi: true,
    });
    expect(joko).not.toHaveProperty("lembarTransfer");
  });

  it("memakai nama jenis ruangan bila nama ruangan asalnya tidak tercatat", async () => {
    listPindahan.mockResolvedValue([pindahan("Joko", { dariRuanganNama: null })]);
    expect((await pindahanService.daftar(BANGSAL))[0].dari).toBe("ICU");
  });

  it("menampilkan pasien IGD yang menuju bangsal, tidak yang kembali ke IGD", async () => {
    listPindahan.mockResolvedValue([pindahan("Joko"), pindahan("Siti", {}, { unit: "IGD" }), pindahan("Budi", { keKelas: null }, { unit: "IGD" })]);
    expect((await pindahanService.daftar(BANGSAL)).map((p) => p.nama)).toEqual(["Joko", "Siti"]);
  });

  it("tidak menampilkan apa pun kepada perawat ICU yang tidak bertugas di bangsal", async () => {
    listPindahan.mockResolvedValue([pindahan("Joko")]);
    expect(await pindahanService.daftar(petugas(["RawatInap"], ["Intensif"]))).toEqual([]);
  });

  it("menolak petugas di luar rawat inap", async () => {
    await expect(pindahanService.daftar(petugas(["IGD"], ["IGD"]))).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(listPindahan).not.toHaveBeenCalled();
  });
});
