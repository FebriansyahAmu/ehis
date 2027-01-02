import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/bedAllocationDal", () => ({}));

import { akhirRawatKunjungan, menungguAdmisi } from "./menungguAdmisi";

const IGD = { id: "k-1", unit: "IGD", areaRawat: "Intensif", status: "Completed", disposisi: "Rawat_Inap" } as const;
const alokasi = (bed: object | null) => ({ findByKunjunganStatus: vi.fn(async () => bed) }) as never;
const jam = (teks: string) => new Date(`2027-01-02T${teks}Z`);

describe("pasien IGD yang menunggu didaftarkan rawat inap", () => {
  it("selama masih menempati bed rawatnya", async () => {
    expect(await menungguAdmisi(IGD, undefined, alokasi({ id: "a-1" }))).toBe(true);
    expect(await menungguAdmisi(IGD, undefined, alokasi(null))).toBe(false);
  });

  it("bukan pasien lain, tanpa menanyakan bednya", async () => {
    const dal = { findByKunjunganStatus: vi.fn() };
    for (const beda of [{ status: "InService" }, { disposisi: "Pulang" }, { unit: "RawatInap" }, { areaRawat: "IGD" }] as const) {
      expect(await menungguAdmisi({ ...IGD, ...beda }, undefined, dal as never)).toBe(false);
    }
    expect(dal.findByKunjunganStatus).not.toHaveBeenCalled();
  });

  it("akhir rawatnya mengikuti bed, bukan jam IGD diselesaikan", async () => {
    const dal = (akhir: [string, Date][]) => ({ listAkhirBedIgd: async () => new Map(akhir) }) as never;
    const selesai = { ...IGD, selesaiAt: jam("01:00") };
    expect(await akhirRawatKunjungan(selesai, jam("06:00"), dal([["k-1", jam("06:00")]]))).toEqual(jam("06:00"));
    expect(await akhirRawatKunjungan(selesai, jam("06:00"), dal([]))).toEqual(jam("01:00"));
    expect(await akhirRawatKunjungan({ ...selesai, unit: "RawatInap" }, jam("06:00"), {} as never)).toEqual(jam("01:00"));
  });
});
