import { describe, expect, it, vi } from "vitest";
import { kumpulkanHalaman, type PilihHalaman } from "./halaman";

const ISI = ["a", "b", "c", "d", "e"];

const sumber = () =>
  vi.fn(async ({ cursor, limit = 1 }: PilihHalaman) => {
    const mulai = cursor ? ISI.indexOf(cursor) + 1 : 0;
    const items = ISI.slice(mulai, mulai + limit);
    return { items, cursor: mulai + limit < ISI.length ? (items.at(-1) ?? null) : null };
  });

describe("kumpulkanHalaman", () => {
  it("mengambil halaman berikutnya sampai habis", async () => {
    const ambil = sumber();
    expect(await kumpulkanHalaman(ambil, { limit: 2 })).toEqual({ items: ISI, cursor: null });
    expect(ambil.mock.calls.map(([pilih]) => pilih.cursor)).toEqual([undefined, "b", "d"]);
  });

  it("satu permintaan bila semuanya muat di halaman pertama", async () => {
    const ambil = sumber();
    await kumpulkanHalaman(ambil, { limit: 5 });
    expect(ambil).toHaveBeenCalledTimes(1);
  });

  it("berhenti di batas halaman dan menandai masih ada sisanya", async () => {
    const ambil = sumber();
    expect(await kumpulkanHalaman(ambil, { limit: 2, maks: 2 })).toEqual({ items: ["a", "b", "c", "d"], cursor: "d" });
    expect(ambil).toHaveBeenCalledTimes(2);
  });

  it("meneruskan keterangan lain dari halaman terakhir", async () => {
    const hasil = await kumpulkanHalaman(async () => ({ items: [1], cursor: null, mode: "mock" }), { limit: 9 });
    expect(hasil.mode).toBe("mock");
  });
});
