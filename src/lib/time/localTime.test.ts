import { describe, expect, it } from "vitest";
import { tanggalUntukJam } from "./localTime";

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
