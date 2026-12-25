import { describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { kirimanMilik, simpanKiriman, tolakTerhapus } from "./simpanKiriman";

const actor = { userId: "u1" } as Actor;

describe("simpanKiriman", () => {
  it("menyimpan sekali bila belum pernah terkirim", async () => {
    const simpan = vi.fn(async () => "baru");
    expect(await simpanKiriman(simpan, async () => null)).toBe("baru");
    expect(simpan).toHaveBeenCalledOnce();
  });

  it("tidak menyimpan lagi bila kirimannya sudah tercatat", async () => {
    const simpan = vi.fn(async () => "baru");
    expect(await simpanKiriman(simpan, async () => "lama")).toBe("lama");
    expect(simpan).not.toHaveBeenCalled();
  });

  it("memakai kiriman pertama bila dua kiriman yang sama tiba bersamaan", async () => {
    const tersimpan = vi.fn<() => Promise<string | null>>().mockResolvedValueOnce(null).mockResolvedValueOnce("pertama");
    expect(await simpanKiriman(async () => { throw new Error("status berubah"); }, tersimpan)).toBe("pertama");
  });

  it("meneruskan penolakan yang memang bukan kiriman ulang", async () => {
    await expect(simpanKiriman(async () => { throw new Error("ditolak"); }, async () => null)).rejects.toThrow("ditolak");
  });
});

describe("kirimanMilik", () => {
  it("hanya mengakui kiriman akun yang sama", async () => {
    const cari = async (id: string) => ({ id, authorUserId: "u1" });
    expect(await kirimanMilik("k1", actor, cari)).toEqual({ id: "k1", authorUserId: "u1" });
    expect(await kirimanMilik("k1", { userId: "u2" } as Actor, cari)).toBeNull();
    expect(await kirimanMilik(undefined, actor, cari)).toBeNull();
  });
});

describe("tolakTerhapus", () => {
  it("menolak kiriman ulang untuk catatan yang sudah dihapus", () => {
    expect(() => tolakTerhapus({ deletedAt: new Date() }, "Tindakan")).toThrow("Tindakan ini sudah dihapus");
    expect(tolakTerhapus({ deletedAt: null }, "Tindakan")).toEqual({ deletedAt: null });
    expect(tolakTerhapus(null, "Tindakan")).toBeNull();
  });
});
