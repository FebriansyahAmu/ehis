import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { menungguMasuk, siapMenjawab, sudahMasukLagi } from "./masukLagi";
import { catatSegar, pulihkanSesi } from "./segarSesi";

const isi = new Map<string, string>();
const minta = vi.fn();
let berhentiMenjawab = () => {};

const jawab = (status: number) => minta.mockResolvedValue({ ok: status === 200, status });

beforeEach(() => {
  isi.clear();
  minta.mockReset();
  vi.useFakeTimers({ now: 10_000 });
  vi.stubGlobal("fetch", minta);
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => isi.get(k) ?? null,
    setItem: (k: string, v: string) => isi.set(k, v),
    removeItem: (k: string) => isi.delete(k),
  });
});

afterEach(() => {
  sudahMasukLagi();
  berhentiMenjawab();
  berhentiMenjawab = () => {};
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("pulihkanSesi", () => {
  it("menyegarkan sekali untuk semua permintaan yang ditolak bersamaan", async () => {
    jawab(200);
    await expect(Promise.all([pulihkanSesi(9_000), pulihkanSesi(9_500)])).resolves.toEqual([true, true]);
    expect(minta).toHaveBeenCalledTimes(1);
  });

  it("tidak menyegarkan lagi bila tab lain sudah melakukannya sesudah permintaan dikirim", async () => {
    catatSegar();
    await expect(pulihkanSesi(9_000)).resolves.toBe(true);
    expect(minta).not.toHaveBeenCalled();
  });

  it("menunggu sesi baru bila tab lain memutarnya pada saat yang sama", async () => {
    minta
      .mockResolvedValueOnce({ ok: false, status: 409 })
      .mockResolvedValueOnce({ ok: false, status: 401 })
      .mockResolvedValue({ ok: true, status: 200 });
    const pulih = pulihkanSesi(9_000);
    await vi.runAllTimersAsync();
    await expect(pulih).resolves.toBe(true);
    expect(minta.mock.calls.map(([jalur]) => jalur)).toEqual(["/api/v1/auth/refresh", "/api/v1/auth/me", "/api/v1/auth/me"]);
  });

  it("meminta masuk lagi bila sesi baru tidak pernah sampai ke peramban ini", async () => {
    berhentiMenjawab = siapMenjawab();
    minta.mockResolvedValueOnce({ ok: false, status: 409 }).mockResolvedValue({ ok: false, status: 401 });
    void pulihkanSesi(9_000);
    await vi.runAllTimersAsync();
    expect(menungguMasuk()).toBe(true);
    expect(isi.size).toBe(0);
  });

  it("tidak meminta masuk lagi saat server tidak terjangkau", async () => {
    berhentiMenjawab = siapMenjawab();
    minta.mockRejectedValue(new TypeError("putus"));
    await expect(pulihkanSesi(9_000)).resolves.toBe(false);
    expect(menungguMasuk()).toBe(false);
  });

  it("langsung gagal di halaman tanpa dialog masuk", async () => {
    jawab(401);
    await expect(pulihkanSesi(9_000)).resolves.toBe(false);
  });

  it("menahan permintaan sampai petugas masuk lagi", async () => {
    berhentiMenjawab = siapMenjawab();
    jawab(401);
    const pertama = pulihkanSesi(9_000);
    await vi.waitFor(() => expect(menungguMasuk()).toBe(true));
    const kedua = pulihkanSesi(9_500);
    sudahMasukLagi();
    await expect(Promise.all([pertama, kedua])).resolves.toEqual([true, true]);
    expect(minta).toHaveBeenCalledTimes(1);
    expect(menungguMasuk()).toBe(false);
  });

  it("melepas permintaan yang dibatalkan halamannya", async () => {
    berhentiMenjawab = siapMenjawab();
    jawab(401);
    const batal = new AbortController();
    const permintaan = pulihkanSesi(9_000, batal.signal);
    await vi.waitFor(() => expect(menungguMasuk()).toBe(true));
    batal.abort();
    await expect(permintaan).rejects.toMatchObject({ name: "AbortError" });
  });
});
