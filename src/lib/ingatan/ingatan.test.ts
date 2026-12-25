import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeIngatan } from "./ingatan";

describe("makeIngatan", () => {
  beforeEach(() => vi.useFakeTimers({ now: 0 }));
  afterEach(() => vi.useRealTimers());

  it("mengembalikan nilai terakhir selama umurnya belum lewat", () => {
    const ingatan = makeIngatan<number>({ maks: 2, umurMs: 1_000 });
    ingatan.simpan("a", 1);
    ingatan.simpan("a", 2);
    vi.setSystemTime(1_000);
    expect(ingatan.ambil("a")).toBe(2);
    vi.setSystemTime(1_001);
    expect(ingatan.ambil("a")).toBeNull();
  });

  it("tanpa umur yang ditentukan, nilai diingat 10 menit", () => {
    const ingatan = makeIngatan<number>({ maks: 1 });
    ingatan.simpan("a", 1);
    vi.setSystemTime(10 * 60_000);
    expect(ingatan.ambil("a")).toBe(1);
    vi.setSystemTime(10 * 60_000 + 1);
    expect(ingatan.ambil("a")).toBeNull();
  });

  it("membuang yang paling lama tidak disimpan saat penuh", () => {
    const ingatan = makeIngatan<number>({ maks: 2, umurMs: 1_000 });
    ingatan.simpan("a", 1);
    ingatan.simpan("b", 2);
    ingatan.simpan("a", 3);
    ingatan.simpan("c", 4);
    expect([ingatan.ambil("a"), ingatan.ambil("b"), ingatan.ambil("c")]).toEqual([3, null, 4]);
  });
});
