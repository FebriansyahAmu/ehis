import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyPeriodePreset, firstOfMonthISO, todayISO } from "./tagihanShared";

describe("tanggal saringan tagihan", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 2, 1, 0, 30));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("memakai tanggal setempat walau baru lewat tengah malam", () => {
    expect(todayISO()).toBe("2027-03-01");
    expect(firstOfMonthISO()).toBe("2027-03-01");
  });

  it("menghitung mundur hari melewati pergantian bulan", () => {
    expect(applyPeriodePreset("7hari")).toEqual({ from: "2027-02-23", to: "2027-03-01" });
    expect(applyPeriodePreset("bulan-ini")).toEqual({ from: "2027-03-01", to: "2027-03-01" });
  });
});
