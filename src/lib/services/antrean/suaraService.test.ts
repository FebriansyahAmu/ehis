import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./displayService", () => ({ displayService: {} }));

import type { PanggilanDTO } from "@/lib/schemas/antrean/display";
import { makeSuaraService } from "./suaraService";

const WAV = new Uint8Array([1]);
const ucapkan = vi.fn();
const panggilan = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  ucapkan.mockResolvedValue(WAV);
  panggilan.mockImplementation(async (id: string) => ({ nomor: `A-${id}`, tujuan: "Loket 1" }) as PanggilanDTO);
});

describe("suaraService", () => {
  it("teks disusun server dari panggilannya, bukan dari peramban", async () => {
    expect(await makeSuaraService({ ucapkan, panggilan }).bacakan({ panggilan: "7", contoh: "Admisi" })).toBe(WAV);
    expect(ucapkan).toHaveBeenCalledWith("Nomor antrean, A, 7. Silakan menuju Loket 1.");
  });

  it.each([
    ["Admisi", "Loket"],
    ["Poli", "Poli"],
  ] as const)("tanpa panggilan membacakan contoh tahap %s", async (contoh, tujuan) => {
    await makeSuaraService({ ucapkan, panggilan }).bacakan({ contoh });
    expect(panggilan).not.toHaveBeenCalled();
    expect(ucapkan).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(`Silakan menuju ${tujuan}`));
  });

  it("beberapa layar yang meminta suara yang sama hanya membuatnya sekali", async () => {
    const { bacakan } = makeSuaraService({ ucapkan, panggilan });
    await Promise.all([bacakan({ panggilan: "7", contoh: "Admisi" }), bacakan({ panggilan: "7", contoh: "Admisi" }), bacakan({ panggilan: "7", contoh: "Admisi" })]);
    expect(ucapkan).toHaveBeenCalledTimes(1);
  });

  it("suara yang gagal dibuat dicoba lagi pada permintaan berikutnya", async () => {
    ucapkan.mockRejectedValueOnce(new Error("mati"));
    const { bacakan } = makeSuaraService({ ucapkan, panggilan });
    await expect(bacakan({ panggilan: "7", contoh: "Admisi" })).rejects.toThrow("mati");
    expect(await bacakan({ panggilan: "7", contoh: "Admisi" })).toBe(WAV);
  });

  it("hanya menyimpan suara yang terakhir dipakai", async () => {
    const { bacakan } = makeSuaraService({ ucapkan, panggilan });
    for (let i = 1; i <= 48; i += 1) await bacakan({ panggilan: String(i), contoh: "Admisi" });
    await bacakan({ panggilan: "1", contoh: "Admisi" });
    await bacakan({ panggilan: "49", contoh: "Admisi" });
    ucapkan.mockClear();
    await bacakan({ panggilan: "1", contoh: "Admisi" });
    expect(ucapkan).not.toHaveBeenCalled();
    await bacakan({ panggilan: "2", contoh: "Admisi" });
    expect(ucapkan).toHaveBeenCalledTimes(1);
  });
});
