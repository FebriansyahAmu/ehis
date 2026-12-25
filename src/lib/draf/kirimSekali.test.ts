import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ApiError } from "@/lib/api/client";
import { uuidBaru } from "@/lib/core/uuid";
import { kirimSekali, lupakanPermintaan, permintaanTertunda } from "./kirimSekali";

const terputus = new ApiError("NETWORK", "putus", 0);
const ditolak = new ApiError("VALIDATION", "ditolak", 422);

async function idTerkirim(kunci: string, isi: unknown, galat?: Error): Promise<string> {
  let dipakai = "";
  await kirimSekali(kunci, isi, async (_, id) => {
    dipakai = id;
    if (galat) throw galat;
  }).catch((e) => expect(e).toBe(galat));
  return dipakai;
}

describe("kirimSekali", () => {
  afterEach(() => vi.useRealTimers());

  it("isi yang belum pasti tersimpan dikirim ulang dengan id yang sama, kapan pun diulang", async () => {
    vi.useFakeTimers();
    const pertama = await idTerkirim("cppt:k1", { isi: "a" }, terputus);
    vi.advanceTimersByTime(3_600_000);
    expect(await idTerkirim("cppt:k1", { isi: "a" })).toBe(pertama);
  });

  it("sesudah tersimpan, isi yang sama adalah catatan baru kecuali ditekan ulang seketika", async () => {
    vi.useFakeTimers();
    const pertama = await idTerkirim("cppt:k5", { isi: "a" });
    vi.advanceTimersByTime(2_000);
    expect(await idTerkirim("cppt:k5", { isi: "a" })).toBe(pertama);
    vi.advanceTimersByTime(10_000);
    expect(await idTerkirim("cppt:k5", { isi: "a" })).not.toBe(pertama);
  });

  it("sesudah ditolak server, percobaan berikutnya memakai id baru", async () => {
    const pertama = await idTerkirim("cppt:k2", "a", ditolak);
    expect(await idTerkirim("cppt:k2", "a")).not.toBe(pertama);
  });

  it("isi yang diubah dan form lain memakai id sendiri", async () => {
    const id = [
      await idTerkirim("cppt:k3", "a", terputus),
      await idTerkirim("cppt:k3", "b", terputus),
      await idTerkirim("cppt:k4", "b", terputus),
    ];
    expect(new Set(id).size).toBe(3);
  });

  it("menyebut permintaan yang belum pasti tersimpan sampai terjawab atau dilupakan", async () => {
    const pertama = await idTerkirim("bayar:k1", "a", terputus);
    expect(permintaanTertunda("bayar:k1")?.id).toBe(pertama);
    await idTerkirim("bayar:k1", "a");
    expect(permintaanTertunda("bayar:k1")).toBeNull();
    await idTerkirim("bayar:k2", "a", terputus);
    lupakanPermintaan("bayar:k2");
    expect(permintaanTertunda("bayar:k2")).toBeNull();
  });

  it("hanya menahan permintaan terbaru", async () => {
    const pertama = await idTerkirim("ic:0", "a", terputus);
    for (let i = 1; i <= 20; i++) await idTerkirim(`ic:${i}`, "a", terputus);
    expect(await idTerkirim("ic:0", "a")).not.toBe(pertama);
  });
});

describe("uuidBaru", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("tetap menghasilkan UUID di alamat http, tempat randomUUID tidak ada", () => {
    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
    expect(z.uuid().safeParse(uuidBaru()).success).toBe(true);
  });
});
