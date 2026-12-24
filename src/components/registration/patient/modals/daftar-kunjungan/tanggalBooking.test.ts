import { describe, expect, it } from "vitest";
import { bisaPilihTanggal, mendatang, pindahTanggal, waktuPertama } from "./tanggalBooking";

const KINI = { ymd: "2026-12-24", hm: "09:15" };

describe("waktu di dialog pendaftaran", () => {
  it("hanya rawat jalan tanpa nomor antrean yang bisa didaftarkan untuk hari lain", () => {
    expect(bisaPilihTanggal("Rawat Jalan", false)).toBe(true);
    expect(bisaPilihTanggal("Rawat Jalan", true)).toBe(false);
    expect(bisaPilihTanggal("IGD", false)).toBe(false);
    expect(bisaPilihTanggal("Rawat Inap", false)).toBe(false);
  });

  it("selama ada kunjungan berjalan, rawat jalan mulai besok dan unit lain tetap hari ini", () => {
    expect(waktuPertama("Rawat Jalan", true, KINI)).toEqual({ tanggal: "2026-12-25", jam: "" });
    expect(waktuPertama("IGD", true, KINI)).toEqual({ tanggal: KINI.ymd, jam: KINI.hm });
    expect(waktuPertama("Rawat Jalan", false, KINI)).toEqual({ tanggal: KINI.ymd, jam: KINI.hm });
  });

  it("jam kedatangan hari ini tidak terbawa menjadi jam booking", () => {
    const hariIni = { tanggal: KINI.ymd, jam: "09:15" };
    const besok = pindahTanggal(hariIni, "2026-12-25", KINI);
    expect(besok).toEqual({ tanggal: "2026-12-25", jam: "" });
    expect(mendatang(besok, KINI)).toBe(true);
  });

  it("jam yang sudah diketik bertahan saat tanggal booking digeser", () => {
    const booking = { tanggal: "2026-12-25", jam: "08:30" };
    expect(pindahTanggal(booking, "2026-12-28", KINI).jam).toBe("08:30");
    expect(pindahTanggal(booking, KINI.ymd, KINI)).toEqual({ tanggal: KINI.ymd, jam: "09:15" });
  });
});
