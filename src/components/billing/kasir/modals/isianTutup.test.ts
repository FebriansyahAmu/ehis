import { afterEach, describe, expect, it, vi } from "vitest";
import { buangTutupSelain, DRAF_TUTUP, hitungKas, periksaTutup, TUTUP_KOSONG } from "./isianTutup";

const TEMPAT = { tab: "billing" };
const isi = { dasar: TUTUP_KOSONG, isian: { saldo: "500000", catatan: "dihitung dua kali" } };
const shift = { bukaSaldoAwal: 200_000, totalByMetode: { Tunai: 400_000 }, totalRefundTunai: 50_000 };

const periksa = (saldo: string, catatan = "") => {
  const isian = { saldo, catatan };
  return periksaTutup(isian, hitungKas(isian, shift));
};

describe("hitungKas", () => {
  it("tidak memberi angka pembanding sebelum uangnya dihitung", () => {
    expect(hitungKas(TUTUP_KOSONG, shift)).toBeNull();
  });

  it("membandingkan uang di laci dengan catatan shift", () => {
    expect(hitungKas({ saldo: "540000", catatan: "" }, shift)).toEqual({ uangDiLaci: 540_000, seharusnya: 550_000, selisih: -10_000 });
  });

  it("laci kosong tetap dihitung", () => {
    expect(hitungKas({ saldo: "0", catatan: "" }, shift)?.selisih).toBe(-550_000);
  });
});

describe("periksaTutup", () => {
  it("menolak shift yang uangnya belum dihitung", () => {
    expect(periksa("").saldo).toBeDefined();
  });

  it("meminta catatan hanya bila ada selisih", () => {
    expect(periksa("550000")).toEqual({});
    expect(periksa("540000").catatan).toContain("kurang Rp10.000");
    expect(periksa("540000", "salah kembalian")).toEqual({});
  });
});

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
