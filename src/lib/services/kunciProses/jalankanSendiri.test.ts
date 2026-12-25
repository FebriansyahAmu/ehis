import { beforeEach, describe, expect, it, vi } from "vitest";

const dipegang = vi.hoisted(() => new Map<string, string>());
const lepas = vi.hoisted(() => vi.fn());

vi.mock("@/lib/dal/kunciProses/kunciProsesDal", () => ({
  ambil: async (kunci: string, pemegang: string) => !dipegang.has(kunci) && !!dipegang.set(kunci, pemegang),
  lepas,
}));

import { jalankanSendiri } from "./jalankanSendiri";

beforeEach(() => {
  dipegang.clear();
  lepas.mockReset().mockImplementation(async (kunci: string, pemegang: string) => {
    if (dipegang.get(kunci) === pemegang) dipegang.delete(kunci);
  });
});

describe("jalankanSendiri", () => {
  it("permintaan kedua ditolak selama yang pertama berjalan, lalu bisa lagi", async () => {
    const { promise, resolve: selesaikan } = Promise.withResolvers<string>();
    const pertama = jalankanSendiri("rujukan:k1", "Sedang diproses", () => promise);
    const kerja = vi.fn(async () => "kedua");
    await expect(jalankanSendiri("rujukan:k1", "Sedang diproses", kerja)).rejects.toMatchObject({ code: "CONFLICT", message: "Sedang diproses" });
    expect(kerja).not.toHaveBeenCalled();
    expect(await jalankanSendiri("rujukan:k2", "Sedang diproses", async () => "lain")).toBe("lain");
    selesaikan("pertama");
    expect(await pertama).toBe("pertama");
    expect(await jalankanSendiri("rujukan:k1", "Sedang diproses", kerja)).toBe("kedua");
  });

  it("kunci dilepas juga saat pekerjaannya gagal", async () => {
    await expect(jalankanSendiri("a", "", () => Promise.reject(new Error("BPJS mati")))).rejects.toThrow("BPJS mati");
    expect(dipegang.size).toBe(0);
  });

  it("gagal melepas kunci tidak mengubah hasil yang sudah selesai", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    lepas.mockRejectedValue(new Error("putus"));
    expect(await jalankanSendiri("a", "", async () => "tersimpan")).toBe("tersimpan");
  });
});
