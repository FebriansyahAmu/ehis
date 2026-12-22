import { describe, expect, it } from "vitest";
import { estimasiDilayani, hariKe, masihBuka, sisaKuota, slotBentrok, slotTerdekat } from "./jadwal";

const slot = (hari: number, jamMulai: string, jamSelesai: string) => ({ hari, jamMulai, jamSelesai });

describe("jadwal", () => {
  it("Senin = 1 dan Minggu = 7", () => {
    expect(hariKe("2026-12-21")).toBe(1);
    expect(hariKe("2026-12-27")).toBe(7);
  });

  it("menemukan jam yang bertumpuk pada hari yang sama saja", () => {
    expect(slotBentrok([slot(1, "08:00", "12:00"), slot(2, "09:00", "11:00")])).toBeNull();
    expect(slotBentrok([slot(1, "08:00", "12:00"), slot(1, "12:00", "14:00")])).toBeNull();
    expect(slotBentrok([slot(1, "11:00", "14:00"), slot(1, "08:00", "12:00")])).not.toBeNull();
  });

  it("slot tutup tepat pada jam selesai", () => {
    expect(masihBuka(slot(1, "08:00", "12:00"), "11:59")).toBe(true);
    expect(masihBuka(slot(1, "08:00", "12:00"), "12:00")).toBe(false);
  });

  it("slot terdekat: yang berjalan, lalu yang berikutnya, lalu yang baru selesai", () => {
    const praktik = [{ slot: slot(3, "08:00", "12:00") }, { slot: slot(3, "13:00", "15:00") }];
    expect(slotTerdekat(praktik, "11:00")?.slot.jamMulai).toBe("08:00");
    expect(slotTerdekat(praktik, "12:05")?.slot.jamMulai).toBe("13:00");
    expect(slotTerdekat(praktik, "15:30")?.slot.jamMulai).toBe("13:00");
    expect(slotTerdekat([], "08:00")).toBeUndefined();
  });

  it("sisa kuota tidak pernah negatif", () => {
    expect(sisaKuota({ kuotaJkn: 10, kuotaNonJkn: 2 }, { jkn: 4, nonJkn: 5 })).toEqual({ jkn: 6, nonJkn: 0 });
  });

  it("perkiraan dilayani dihitung dari jam mulai dan tidak lebih awal dari sekarang", () => {
    const praktik = { ...slot(3, "08:00", "12:00"), menitPerPasien: 10 };
    const subuh = new Date("2026-12-22T22:00:00.000Z");
    const siang = new Date("2026-12-23T04:00:00.000Z");
    expect(estimasiDilayani("2026-12-23", praktik, 3, subuh).toISOString()).toBe("2026-12-23T01:30:00.000Z");
    expect(estimasiDilayani("2026-12-23", praktik, 3, siang)).toEqual(siang);
  });
});
