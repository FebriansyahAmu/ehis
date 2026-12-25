import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { kirimSekali, lupakanPermintaan } from "./kirimSekali";
import { pantauPengiriman, selamaMengirim, statusPengiriman, terimaKiriman, umumkanTerkirim } from "./pengiriman";

const kirim = (kunci: string, balasan: () => Promise<unknown>) => selamaMengirim(kunci, () => kirimSekali(kunci, { a: 1 }, balasan));

describe("status pengiriman", () => {
  it("terlihat oleh form yang dibuka kembali selama masih berjalan", async () => {
    let selesai = () => {};
    const kabar = vi.fn();
    const berhenti = pantauPengiriman(kabar);
    const kiriman = kirim("lab:1", () => new Promise<void>((r) => { selesai = r; }));

    expect(statusPengiriman("lab:1")).toBe("mengirim");
    expect(statusPengiriman("lab:2")).toBe("siap");
    selesai();
    await kiriman;
    expect(statusPengiriman("lab:1")).toBe("siap");
    expect(kabar).toHaveBeenCalledTimes(2);
    berhenti();
  });

  it("belum pasti bila server tidak menjawab, sampai permintaannya dilupakan", async () => {
    await expect(kirim("lab:3", () => Promise.reject(new TypeError("putus")))).rejects.toThrow("putus");
    expect(statusPengiriman("lab:3")).toBe("belum-pasti");
    lupakanPermintaan("lab:3");
    expect(statusPengiriman("lab:3")).toBe("siap");
  });

  it("siap lagi bila server menolak", async () => {
    await expect(kirim("lab:4", () => Promise.reject(new ApiError("VALIDATION", "kurang", 422)))).rejects.toThrow("kurang");
    expect(statusPengiriman("lab:4")).toBe("siap");
  });
});

describe("kabar order terkirim", () => {
  it("sampai ke form yang sedang terbuka", () => {
    const lama = vi.fn();
    const baru = vi.fn();
    const lepasLama = terimaKiriman("rad:1", lama);
    const lepasBaru = terimaKiriman("rad:1", baru);
    lepasLama();

    expect(umumkanTerkirim("rad:1", { items: [] })).toBe(true);
    expect(baru).toHaveBeenCalledWith({ items: [] });
    expect(lama).not.toHaveBeenCalled();

    lepasBaru();
    expect(umumkanTerkirim("rad:1", { items: [] })).toBe(false);
  });
});
