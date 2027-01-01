import { describe, expect, it } from "vitest";
import { bacaJadwal } from "./bacaJadwal";

const jam = (teks: string) => new Date(`2027-01-02T${teks}:00`);

describe("teks jadwal pengukuran", () => {
  it("menyebut jam berikutnya, lalu lama terlambatnya", () => {
    expect(bacaJadwal(null, jam("10:00"))).toEqual({ lewat: false, teks: "Belum ada pengukuran pertama" });
    expect(bacaJadwal(jam("11:00"), jam("10:59"))).toMatchObject({ lewat: false });
    expect(bacaJadwal(jam("11:00"), jam("11:00"))).toEqual({ lewat: true, teks: "Waktunya diukur" });
    expect(bacaJadwal(jam("11:00"), jam("11:12"))).toEqual({ lewat: true, teks: "Terlambat 12 mnt, ukur sekarang" });
    expect(bacaJadwal(jam("01:00"), jam("11:05"))).toEqual({ lewat: true, teks: "Terlambat 10 j 5 mnt, ukur sekarang" });
  });
});
