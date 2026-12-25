import { afterEach, describe, expect, it, vi } from "vitest";
import { buangTutupSelain, DRAF_TUTUP, TUTUP_KOSONG } from "./isianTutup";

const TEMPAT = { tab: "billing" };
const isi = { dasar: TUTUP_KOSONG, isian: { saldo: "500000", catatan: "dihitung dua kali" } };

describe("buangTutupSelain", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("membuang isian shift yang sudah tertutup dan mempertahankan shift berjalan", () => {
    vi.stubGlobal("window", { addEventListener: vi.fn(), removeEventListener: vi.fn() });
    DRAF_TUTUP.tulis("lama", TEMPAT, isi);
    DRAF_TUTUP.tulis("berjalan", TEMPAT, isi);
    buangTutupSelain("berjalan");
    expect(DRAF_TUTUP.baca("lama")).toBeNull();
    expect(DRAF_TUTUP.baca("berjalan")?.isi).toEqual(isi);
    buangTutupSelain(undefined);
    expect(DRAF_TUTUP.baca("berjalan")).toBeNull();
  });
});
