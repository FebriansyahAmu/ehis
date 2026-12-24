import { describe, expect, it } from "vitest";
import { waktuLayanan } from "./tanggal";

const HARI = new Date("2026-12-23T00:00:00.000Z");

describe("waktuLayanan", () => {
  it.each([
    ["pada harinya", "2026-12-23T03:00:00.000Z"],
    ["sebelum harinya", "2026-12-20T03:00:00.000Z"],
    ["satu menit sebelum tengah malam di rumah sakit", "2026-12-23T16:59:30.000Z"],
  ])("%s: waktu sebenarnya", (_, kini) => {
    expect(waktuLayanan(HARI, new Date(kini))).toEqual(new Date(kini));
  });

  it("sesudah harinya lewat: menit terakhir hari itu", () => {
    expect(waktuLayanan(HARI, new Date("2026-12-23T17:00:00.000Z"))).toEqual(new Date("2026-12-23T16:59:00.000Z"));
    expect(waktuLayanan(HARI, new Date("2026-12-30T03:00:00.000Z"))).toEqual(new Date("2026-12-23T16:59:00.000Z"));
  });
});
