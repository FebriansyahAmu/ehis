import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getDisplay: vi.fn(),
  getDisplayPoli: vi.fn(),
  getDisplayFarmasi: vi.fn(),
  bukaSiaranDisplay: vi.fn(),
  bukaSiaranFarmasi: vi.fn(),
  bukaSiaranPoli: vi.fn(),
}));
vi.mock("@/lib/api/antrean/display", () => api);

import type { DisplayDTO } from "@/lib/schemas/antrean/display";
import { sambungkanSiaran, siaranFarmasi, siaranPoli } from "./siaran";

const isi = (waktu: string): DisplayDTO => ({ waktu, panggilan: [], menunggu: { Admisi: 0, Poli: 0, Farmasi: 0 } });

class AliranPalsu extends EventTarget {
  close = vi.fn();
  kirim(jenis: string, data = "1") {
    this.dispatchEvent(Object.assign(new Event(jenis), { data }));
  }
}

function siapkan(ambil: () => Promise<DisplayDTO>) {
  const aliran: AliranPalsu[] = [];
  const buka = vi.fn(() => {
    const baru = new AliranPalsu();
    aliran.push(baru);
    return baru;
  });
  const diterima: string[] = [];
  const onPutus = vi.fn();
  const ambilPalsu = vi.fn(ambil);
  const tutup = sambungkanSiaran({ onIsi: (d) => diterima.push(d.waktu), onPutus }, { ambil: ambilPalsu, buka });
  return { aliran, buka, diterima, onPutus, ambil: ambilPalsu, tutup };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("sambungkanSiaran", () => {
  it("memuat isi terkini dulu, lalu mengikuti siaran", async () => {
    const { aliran, diterima, tutup } = siapkan(async () => isi("awal"));
    await vi.advanceTimersByTimeAsync(10);
    aliran[0].kirim("display", JSON.stringify(isi("baru")));
    expect(diterima).toEqual(["awal", "baru"]);
    tutup();
    expect(aliran[0].close).toHaveBeenCalled();
  });

  it("aliran yang putus disambung lagi lewat pemuatan isi, tanpa pesan galat", async () => {
    const { aliran, ambil, buka, onPutus, tutup } = siapkan(async () => isi("x"));
    await vi.advanceTimersByTimeAsync(10);
    aliran[0].kirim("error");
    aliran[0].kirim("error");
    await vi.advanceTimersByTimeAsync(1_100);
    expect(ambil).toHaveBeenCalledTimes(2);
    expect(buka).toHaveBeenCalledTimes(2);
    expect(onPutus).not.toHaveBeenCalled();
    tutup();
  });

  it("aliran yang diam terlalu lama dianggap putus, detak menjaganya tetap hidup", async () => {
    const { aliran, buka, tutup } = siapkan(async () => isi("x"));
    await vi.advanceTimersByTimeAsync(10);
    for (let i = 0; i < 4; i += 1) {
      await vi.advanceTimersByTimeAsync(20_000);
      aliran[0].kirim("detak");
    }
    expect(buka).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(52_000);
    expect(aliran[0].close).toHaveBeenCalled();
    expect(buka).toHaveBeenCalledTimes(2);
    tutup();
  });

  it("server mati diberitahukan mulai kegagalan kedua, dengan jeda yang makin panjang", async () => {
    const { ambil, buka, onPutus, tutup } = siapkan(async () => {
      throw new Error("mati");
    });
    await vi.advanceTimersByTimeAsync(500);
    expect(onPutus).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(3_000);
    expect(onPutus).toHaveBeenCalled();
    expect(ambil).toHaveBeenCalledTimes(3);
    expect(buka).not.toHaveBeenCalled();
    tutup();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(ambil).toHaveBeenCalledTimes(3);
  });
});

describe("siaran per tempat", () => {
  it.each([
    ["poli", siaranPoli, api.getDisplayPoli, api.bukaSiaranPoli],
    ["pos", siaranFarmasi, api.getDisplayFarmasi, api.bukaSiaranFarmasi],
  ])("isi awal dan siarannya memakai saringan %s yang sama", async (kunci, siaran, ambilIsi, bukaSiaran) => {
    const { ambil, buka } = siaran("t-1,t-2");
    const { signal } = new AbortController();
    await ambil(signal);
    buka();
    expect(ambilIsi).toHaveBeenCalledWith({ [kunci]: "t-1,t-2" }, signal);
    expect(bukaSiaran).toHaveBeenCalledWith({ [kunci]: "t-1,t-2" });
  });
});
