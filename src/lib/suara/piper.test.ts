import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ucapkan } from "./piper";

const wav = (isi = "RIFF....WAVE") => new Response(isi, { status: 200 });

beforeEach(() => {
  vi.stubEnv("PIPER_URL", "http://127.0.0.1:5000");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("piper", () => {
  it("mengirim teks dengan lafal yang dibetulkan dan mengembalikan WAV", async () => {
    const kirim = vi.spyOn(globalThis, "fetch").mockResolvedValue(wav());
    const isi = await ucapkan("Silakan menuju Loket 2.");
    expect(Buffer.from(isi).toString()).toBe("RIFF....WAVE");
    const [alamat, opsi] = kirim.mock.calls[0];
    expect(String(alamat)).toBe("http://127.0.0.1:5000/synthesize");
    expect(JSON.parse(String(opsi?.body)).text).toBe("Silakan menuju [[lˈokɛt]] 2.");
  });

  it("belum diatur ditolak tanpa memanggil siapa pun", async () => {
    vi.stubEnv("PIPER_URL", "");
    const kirim = vi.spyOn(globalThis, "fetch");
    await expect(ucapkan("uji")).rejects.toMatchObject({ code: "UPSTREAM_ERROR" });
    expect(kirim).not.toHaveBeenCalled();
  });

  it("server mati, menolak, atau menjawab selain WAV menjadi galat layanan luar", async () => {
    const kirim = vi.spyOn(globalThis, "fetch");
    kirim.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    await expect(ucapkan("uji")).rejects.toMatchObject({ code: "UPSTREAM_ERROR" });
    kirim.mockResolvedValueOnce(new Response("galat", { status: 500 }));
    await expect(ucapkan("uji")).rejects.toMatchObject({ code: "UPSTREAM_ERROR" });
    kirim.mockResolvedValueOnce(wav("<html>"));
    await expect(ucapkan("uji")).rejects.toMatchObject({ code: "UPSTREAM_ERROR" });
  });
});
