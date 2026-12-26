import { describe, expect, it } from "vitest";
import { labelPerangkat } from "./labelZona";
import { jamLokal, tanggalJam, tanggalUntukJam, waktuBerzona } from "./localTime";

describe("tanggalUntukJam", () => {
  it("memakai hari ini untuk jam yang sudah lewat atau baru akan tiba", () => {
    expect(tanggalUntukJam("05:10", new Date(2026, 11, 26, 5, 20))).toBe("2026-12-26");
    expect(tanggalUntukJam("14:30", new Date(2026, 11, 26, 14, 20))).toBe("2026-12-26");
  });

  it("membaca jam malam yang diketik sesudah tengah malam sebagai kemarin", () => {
    expect(tanggalUntukJam("23:50", new Date(2026, 11, 26, 0, 30))).toBe("2026-12-25");
    expect(tanggalUntukJam("23:50", new Date(2027, 0, 1, 0, 30))).toBe("2026-12-31");
  });

  it("jam yang belum terbaca memakai hari ini", () => {
    expect(tanggalUntukJam("", new Date(2026, 11, 26, 5, 20))).toBe("2026-12-26");
  });
});

describe("tanggal dan jam dari server", () => {
  const dini = new Date(2026, 11, 26, 0, 30).toISOString();

  it("mengikuti zona perangkat, bukan UTC", () => {
    expect(tanggalJam(dini)).toBe("2026-12-26 00:30");
    expect(jamLokal(dini)).toBe("00:30");
    expect(jamLokal(new Date(2026, 11, 26, 23, 5))).toBe("23:05");
  });

  it("menyebut zona yang sesuai dengan jam yang ditampilkan", () => {
    expect(waktuBerzona(dini)).toBe(`2026-12-26 00:30 ${labelPerangkat(new Date(dini))}`);
  });

  it("kosong bila waktunya belum ada", () => {
    expect([tanggalJam(null), waktuBerzona(undefined), waktuBerzona("bukan tanggal")]).toEqual(["", "", ""]);
  });
});
