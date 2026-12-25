import { describe, expect, it } from "vitest";
import { waktuDraf } from "./waktuDraf";

const pada = new Date(2026, 11, 24, 9, 5);

describe("waktuDraf", () => {
  it("menyebut jam saja untuk isian hari ini", () => {
    expect(waktuDraf(pada.getTime(), new Date(2026, 11, 24, 23, 59))).toBe("pukul 09.05");
  });

  it("menambahkan tanggal untuk isian hari sebelumnya", () => {
    expect(waktuDraf(pada.getTime(), new Date(2026, 11, 25, 0, 1))).toBe("24 Des pukul 09.05");
  });
});
