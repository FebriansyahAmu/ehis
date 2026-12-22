import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aliranSse, type KirimPeristiwa } from "./sse";

const baca = async (pembaca: ReadableStreamDefaultReader<Uint8Array>) => new TextDecoder().decode((await pembaca.read()).value);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("aliranSse", () => {
  it("mengirim peristiwa dan berhenti saat peramban pergi", async () => {
    const berhenti = vi.fn();
    const kendali = new AbortController();
    const jawaban = aliranSse(kendali.signal, (kirim) => {
      kirim("display", "{}");
      return berhenti;
    });
    expect(jawaban.headers.get("Content-Type")).toContain("text/event-stream");
    const pembaca = jawaban.body!.getReader();
    expect(await baca(pembaca)).toBe("event: display\ndata: {}\n\n");
    expect(await baca(pembaca)).toBe("event: detak\ndata: 1\n\n");
    kendali.abort();
    expect((await pembaca.read()).done).toBe(true);
    expect(berhenti).toHaveBeenCalledTimes(1);
  });

  it("ditutup sesudah 15 menit supaya sesi diperiksa ulang", async () => {
    const berhenti = vi.fn();
    aliranSse(new AbortController().signal, () => berhenti);
    await vi.advanceTimersByTimeAsync(15 * 60_000 + 100);
    expect(berhenti).toHaveBeenCalledTimes(1);
  });

  it("peramban yang tidak lagi membaca diputus", () => {
    const berhenti = vi.fn();
    let kirim: KirimPeristiwa = () => undefined;
    aliranSse(new AbortController().signal, (k) => {
      kirim = k;
      return berhenti;
    });
    for (let i = 0; i < 200; i += 1) kirim("display", "{}");
    expect(berhenti).toHaveBeenCalledTimes(1);
  });

  it("langganan yang ditolak membatalkan jawaban", () => {
    expect(() =>
      aliranSse(new AbortController().signal, () => {
        throw new Error("penuh");
      }),
    ).toThrow("penuh");
  });
});
