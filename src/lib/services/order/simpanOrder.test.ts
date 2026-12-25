import { describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { simpanOrder } from "./simpanOrder";

const actor = { userId: "u1" } as Actor;
const order = { id: "o1", kunjunganId: "k1", authorUserId: "u1", status: "Menunggu" };
const kembar = Object.assign(new Error("kembar"), { code: "P2002" });
const permintaan = { permintaanId: "o1", kunjunganId: "k1", actor };

describe("menyimpan order satu kali", () => {
  it("menyimpan tanpa mencari bila belum pernah terkirim", async () => {
    const cari = vi.fn();
    await expect(simpanOrder(async () => order, cari, permintaan)).resolves.toBe(order);
    expect(cari).not.toHaveBeenCalled();
  });

  it("mengembalikan order yang sudah tersimpan saat dikirim ulang", async () => {
    const simpan = () => Promise.reject(kembar);
    await expect(simpanOrder(simpan, async () => order, permintaan)).resolves.toBe(order);
  });

  it.each([
    ["kunjungan lain", { ...order, kunjunganId: "k2" }],
    ["akun lain", { ...order, authorUserId: "u2" }],
    ["tidak ada", null],
  ])("menolak nomor permintaan milik %s", async (_nama, tersimpan) => {
    const simpan = () => Promise.reject(kembar);
    await expect(simpanOrder(simpan, async () => tersimpan, permintaan)).rejects.toBe(kembar);
  });

  it("meminta kirim ulang bila order itu sudah dibatalkan", async () => {
    const dibatalkan = { ...order, status: "Dibatalkan" };
    await expect(simpanOrder(() => Promise.reject(kembar), async () => dibatalkan, permintaan)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("meneruskan galat lain", async () => {
    const galat = new Error("putus");
    await expect(simpanOrder(() => Promise.reject(galat), async () => order, permintaan)).rejects.toBe(galat);
  });
});
