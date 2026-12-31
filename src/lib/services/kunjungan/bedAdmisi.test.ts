import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  listDitahanPasien: vi.fn(),
  findById: vi.fn(),
  alokasi: { lepasPesanan: vi.fn(), release: vi.fn(), releaseOccupied: vi.fn(), occupy: vi.fn(), findOccupied: vi.fn() },
}));
vi.mock("@/lib/dal/bedAllocationDal", () => ({ listDitahanPasien: palsu.listDitahanPasien }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: palsu.findById }));
vi.mock("@/lib/services/bedAllocationService", () => ({ bedAllocationService: palsu.alokasi }));

import { bedUntukAdmisi, kembalikanBedAsal, lepasSesudahSelesai, pindahkanBedDitahan } from "./bedAdmisi";

const TX = {} as never;
const DITAHAN = { patientId: "p", kunjunganId: "igd", bedId: "b2", bedKode: "ICU-2", ruanganId: "icu", ruanganNama: "ICU", kelas: "ICU" as const };
const igd = (isi: object = {}) => ({ id: "igd", unit: "IGD", areaRawat: "Intensif" as const, ...isi });

beforeEach(() => {
  vi.resetAllMocks();
  palsu.listDitahanPasien.mockResolvedValue([DITAHAN]);
  palsu.alokasi.releaseOccupied.mockResolvedValue(1);
});

describe("bed pasien IGD yang diadmisi", () => {
  it("bed ruang rawat tetap dipegang bila disposisinya rawat inap", async () => {
    await lepasSesudahSelesai(igd(), "Rawat_Inap", TX);
    expect(palsu.alokasi.lepasPesanan).toHaveBeenCalledWith("igd", TX);
    expect(palsu.alokasi.release).not.toHaveBeenCalled();
  });

  it.each([
    ["pasien pulang", igd(), "Pulang"],
    ["bednya masih di IGD", igd({ areaRawat: "IGD" }), "Rawat_Inap"],
    ["kunjungannya rawat inap", igd({ unit: "RawatInap" }), "Rawat_Inap"],
  ])("bed dilepas bila %s", async (_, kunjungan, disposisi) => {
    await lepasSesudahSelesai(kunjungan, disposisi, TX);
    expect(palsu.alokasi.release).toHaveBeenCalledWith("igd", TX);
  });

  it("admisi hanya boleh memakai bed yang sedang dipegang pasien", async () => {
    const daftar = (isi: object) => bedUntukAdmisi({ patientId: "p", unit: "RawatInap", ruanganId: "icu", bedId: "b2", ...isi }, TX);
    await expect(daftar({})).resolves.toEqual(DITAHAN);
    await expect(daftar({ bedId: "b1" })).rejects.toMatchObject({ code: "VALIDATION", details: { fields: { bedId: expect.stringContaining("ICU-2") } } });
    await expect(daftar({ unit: "RawatJalan" })).resolves.toBeNull();
    palsu.listDitahanPasien.mockResolvedValue([]);
    await expect(daftar({ bedId: "b1" })).resolves.toBeNull();
  });

  it("bed dipindahkan ke kunjungan rawat inap tanpa pernah kosong untuk pasien lain", async () => {
    await pindahkanBedDitahan(DITAHAN, "ri", TX);
    expect(palsu.alokasi.occupy).toHaveBeenCalledWith("b2", "ri", TX);
    palsu.alokasi.releaseOccupied.mockResolvedValue(0);
    await expect(pindahkanBedDitahan(DITAHAN, "ri", TX)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it.each([
    ["selesai", { status: "Completed", disposisi: "Rawat_Inap" }],
    ["dibuka lagi untuk koreksi", { status: "InService", disposisi: null }],
  ])("bed kembali ke kunjungan IGD yang %s bila admisinya dibatalkan", async (_, keadaan) => {
    palsu.alokasi.findOccupied.mockResolvedValue({ bedId: "b2" });
    palsu.findById.mockResolvedValue(igd({ ...keadaan, bedId: "b2" }));
    await kembalikanBedAsal("ri", "igd", TX);
    expect(palsu.alokasi.release).toHaveBeenCalledWith("ri", TX);
    expect(palsu.alokasi.occupy).toHaveBeenCalledWith("b2", "igd", TX);
  });

  it("bed tidak kembali bila yang dipesan belum ditempati atau bednya berbeda", async () => {
    palsu.findById.mockResolvedValue(igd({ status: "Completed", disposisi: "Rawat_Inap", bedId: "b1" }));
    palsu.alokasi.findOccupied.mockResolvedValue({ bedId: "b2" });
    await kembalikanBedAsal("ri", "igd", TX);
    palsu.alokasi.findOccupied.mockResolvedValue(null);
    await kembalikanBedAsal("ri", "igd", TX);
    expect(palsu.alokasi.release).toHaveBeenCalledTimes(2);
    expect(palsu.alokasi.occupy).not.toHaveBeenCalled();
  });
});
