import { describe, expect, it, vi } from "vitest";
import { makePenyiar } from "./penyiar";

const tunggu = () => new Promise((selesai) => setTimeout(selesai, 0));

function siapkan() {
  const selesaikan: Record<string, () => void> = {};
  const sinyal: Record<string, AbortSignal> = {};
  const siarkan = vi.fn((item: string, signal: AbortSignal) => {
    sinyal[item] = signal;
    return new Promise<void>((selesai) => {
      selesaikan[item] = selesai;
    });
  });
  const kini: (string | null)[] = [];
  const penyiar = makePenyiar<string>(siarkan, (item) => kini.push(item));
  return { penyiar, siarkan, selesaikan, sinyal, kini };
}

describe("penyiar", () => {
  it("mengumumkan satu per satu sesuai urutan", async () => {
    const { penyiar, siarkan, selesaikan, kini } = siapkan();
    penyiar.antre(["a", "b"]);
    await tunggu();
    expect(siarkan).toHaveBeenCalledTimes(1);
    selesaikan.a();
    await tunggu();
    expect(siarkan).toHaveBeenCalledTimes(2);
    selesaikan.b();
    await tunggu();
    expect(kini).toEqual(["a", "b", null]);
  });

  it("pengumuman yang gagal tidak menahan antrean berikutnya", async () => {
    const galat = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const siarkan = vi.fn(async (item: string) => {
      if (item === "a") throw new Error("putus");
    });
    makePenyiar<string>(siarkan, () => undefined).antre(["a", "b"]);
    await tunggu();
    expect(siarkan).toHaveBeenCalledTimes(2);
    expect(galat).toHaveBeenCalledTimes(1);
    galat.mockRestore();
  });

  it("dihentikan mengosongkan antrean, dan panggilan sesudahnya tetap diumumkan", async () => {
    const { penyiar, siarkan, selesaikan, sinyal, kini } = siapkan();
    penyiar.antre(["a", "b"]);
    await tunggu();
    penyiar.hentikan();
    expect(sinyal.a.aborted).toBe(true);
    penyiar.antre(["c"]);
    selesaikan.a();
    await tunggu();
    expect(siarkan.mock.calls.map(([item]) => item)).toEqual(["a", "c"]);
    expect(kini).toEqual(["a", null, "c"]);
  });
});
