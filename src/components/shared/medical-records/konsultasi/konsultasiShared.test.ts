import { describe, expect, it } from "vitest";
import { jamLokal, localYmd } from "@/lib/time/localTime";
import { elapsedSince } from "./konsultasiShared";

const sejak = (menit: number) => {
  const dikirim = new Date(Date.now() - menit * 60_000);
  return elapsedSince(localYmd(dikirim), jamLokal(dikirim));
};

describe("elapsedSince", () => {
  it("menghitung dari jam yang ditampilkan, bukan dari UTC", () => {
    expect(sejak(5)).toBe("5 menit");
    expect(sejak(125)).toBe("2 jam 5 mnt");
    expect(sejak(26 * 60)).toBe("1 hari 2 jam");
  });
});
