import { describe, expect, it } from "vitest";
import { pastikanBisaDijadwalkan, rentangBentrok } from "./jadwalKunjungan";

const KINI = new Date("2026-12-23T02:30:00.000Z");
const hari = (tanggal: string) => new Date(`${tanggal}T02:30:00.000Z`);

describe("pastikanBisaDijadwalkan", () => {
  it.each(["IGD", "RawatInap", "RawatJalan"])("%s boleh didaftarkan untuk hari ini", (unit) => {
    expect(() => pastikanBisaDijadwalkan(unit, KINI, KINI)).not.toThrow();
  });

  it("rawat jalan boleh sampai 90 hari ke depan", () => {
    expect(() => pastikanBisaDijadwalkan("RawatJalan", hari("2027-03-23"), KINI)).not.toThrow();
    expect(() => pastikanBisaDijadwalkan("RawatJalan", hari("2027-03-24"), KINI)).toThrow("90 hari");
  });

  it.each(["IGD", "RawatInap"])("%s ditolak untuk hari lain", (unit) => {
    expect(() => pastikanBisaDijadwalkan(unit, hari("2026-12-24"), KINI)).toThrow("rawat jalan");
  });
});

describe("rentangBentrok", () => {
  const AWAL_HARI_INI = new Date("2026-12-22T17:00:00.000Z");
  const AKHIR_HARI_INI = new Date("2026-12-23T16:59:59.999Z");

  it("pendaftaran hari ini bentrok dengan kunjungan yang belum selesai sampai akhir hari ini", () => {
    expect(rentangBentrok("RawatJalan", KINI, KINI)).toEqual({
      dari: undefined,
      sampai: AKHIR_HARI_INI,
      bookingSejak: AWAL_HARI_INI,
    });
  });

  it.each(["IGD", "RawatInap"])("%s tidak tertahan booking rawat jalan yang belum check-in", (unit) => {
    expect(rentangBentrok(unit, KINI, KINI)).toEqual({ dari: undefined, sampai: AKHIR_HARI_INI, bookingSejak: undefined });
  });

  it("pendaftaran hari lain hanya bentrok dengan kunjungan di hari itu", () => {
    expect(rentangBentrok("RawatJalan", hari("2026-12-30"), KINI)).toEqual({
      dari: new Date("2026-12-29T17:00:00.000Z"),
      sampai: new Date("2026-12-30T16:59:59.999Z"),
      bookingSejak: AWAL_HARI_INI,
    });
  });
});
