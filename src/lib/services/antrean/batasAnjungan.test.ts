import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ tambah: vi.fn(), hapusSebelum: vi.fn() }));
vi.mock("@/lib/dal/antrean/percobaanDal", () => palsu);

import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import { makeBatasAnjungan } from "./batasAnjungan";

const KINI = new Date("2026-12-24T03:00:00.000Z");
const ACTOR = { userId: "u-1" } as Actor;
const { batasiAkun, batasiIdentitas, batasiNama } = makeBatasAnjungan({ clock: fixedClock(KINI) });

beforeEach(() => {
  vi.resetAllMocks();
  palsu.tambah.mockResolvedValue({ jumlah: 2, mulai: KINI });
});

describe("batas percobaan anjungan", () => {
  it("dihitung per akun dan per identitas dengan kunci terpisah", async () => {
    await batasiAkun(ACTOR);
    await batasiIdentitas("hash");
    await batasiNama("hash");
    const kunci = palsu.tambah.mock.calls.map(([k]) => k);
    expect(kunci).toEqual(["anjungan:akun:u-1", "anjungan:identitas:hash", "anjungan-farmasi:nama:hash"]);
  });

  it("percobaan ke-8 masih boleh, ke-9 ditolak dengan sisa waktu tunggu", async () => {
    const mulai = new Date("2026-12-24T02:50:00.000Z");
    palsu.tambah.mockResolvedValue({ jumlah: 8, mulai });
    await expect(batasiIdentitas("hash")).resolves.toBeUndefined();
    palsu.tambah.mockResolvedValue({ jumlah: 9, mulai });
    await expect(batasiIdentitas("hash")).rejects.toMatchObject({
      code: "RATE_LIMITED",
      details: { retryAfterSec: 300 },
    });
  });

  it("baris kedaluwarsa dibersihkan saat hitungan baru dimulai", async () => {
    await batasiAkun(ACTOR);
    expect(palsu.hapusSebelum).not.toHaveBeenCalled();
    palsu.tambah.mockResolvedValue({ jumlah: 1, mulai: KINI });
    await batasiAkun(ACTOR);
    expect(palsu.hapusSebelum).toHaveBeenCalledWith(new Date("2026-12-24T02:45:00.000Z"));
  });
});
