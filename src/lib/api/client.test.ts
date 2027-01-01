import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pulihkan = vi.hoisted(() => vi.fn());
const segarkan = vi.hoisted(() => vi.fn());
vi.mock("@/lib/sesi/segarSesi", () => ({ pulihkanSesi: pulihkan, segarkanDiam: segarkan }));

import { getVersion } from "@/lib/realtime/perubahanRekam";
import { api } from "./client";

const jawab = (status: number, details?: object) =>
  new Response(JSON.stringify(status < 400 ? { ok: true, data: "isi" } : { ok: false, error: { code: "X", message: "habis", details } }), { status });
const minta = vi.fn();

beforeEach(() => {
  minta.mockReset().mockResolvedValueOnce(jawab(401)).mockResolvedValue(jawab(200));
  pulihkan.mockReset().mockResolvedValue(true);
  segarkan.mockReset().mockResolvedValue(true);
  vi.stubGlobal("fetch", minta);
});
afterEach(() => vi.unstubAllGlobals());

describe("sesi habis saat meminta data", () => {
  it("memulihkan sesi lalu mengulang permintaan", async () => {
    await expect(api.get("/patients")).resolves.toMatchObject({ data: "isi" });
    expect(pulihkan).toHaveBeenCalledTimes(1);
  });

  it("permintaan latar tidak memperpanjang sesi", async () => {
    await expect(api.get("/antrean/sesi/menunggu", { tanpaPulihSesi: true })).rejects.toMatchObject({ status: 401 });
    expect(pulihkan).not.toHaveBeenCalled();
    expect(segarkan).not.toHaveBeenCalled();
    expect(minta).toHaveBeenCalledTimes(1);
  });

  it("permintaan latar menyegarkan sesi sekali saat haknya berubah, tanpa meminta masuk lagi", async () => {
    minta.mockReset().mockResolvedValueOnce(jawab(401, { sesiBerubah: true })).mockResolvedValue(jawab(200));
    await expect(api.get("/antrean/sesi/menunggu", { tanpaPulihSesi: true })).resolves.toMatchObject({ data: "isi" });
    expect(segarkan).toHaveBeenCalledTimes(1);
    expect(pulihkan).not.toHaveBeenCalled();
  });
});

describe("tulisan yang ditolak karena akses", () => {
  const ditolak = { aksesDitolak: { kunjunganId: "k-1", area: "Intensif", bisaDarurat: true } };

  it("memberi tahu layar rekam medisnya, tetapi tidak untuk permintaan baca", async () => {
    minta.mockReset().mockImplementation(async () => jawab(403, ditolak));
    await expect(api.get("/kunjungan/k-1/akses")).rejects.toMatchObject({ status: 403 });
    expect(getVersion("k-1", "akses")).toBe(0);
    await expect(api.post("/kunjungan/k-1/cppt", {})).rejects.toMatchObject({ status: 403 });
    expect(getVersion("k-1", "akses")).toBe(1);
  });
});
