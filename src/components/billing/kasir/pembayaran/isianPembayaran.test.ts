import { describe, expect, it } from "vitest";
import {
  BAYAR_KOSONG, depositKosong, keNominal, medanPertamaSalah, nominalBerlaku, periksaBayar, pilihMetode, susunKiriman,
} from "./isianPembayaran";

const SHIFT = "11111111-1111-4111-8111-111111111111";
const transfer = { ...BAYAR_KOSONG, metode: "Transfer" as const };

describe("periksaBayar", () => {
  it("menerima pembayaran tunai sebesar sisa tagihan", () => {
    const galat = periksaBayar(BAYAR_KOSONG, nominalBerlaku(BAYAR_KOSONG, 150_000), { maks: 150_000, sebutan: "sisa tagihan" });
    expect(medanPertamaSalah(galat)).toBeUndefined();
  });

  it("menolak nominal nol dan nominal di atas batas", () => {
    const batas = { maks: 150_000, sebutan: "sisa tagihan" };
    expect(periksaBayar(BAYAR_KOSONG, 0, batas).nominal).toBeDefined();
    expect(periksaBayar(BAYAR_KOSONG, 150_001, batas).nominal).toContain("sisa tagihan");
  });

  it("tidak membatasi nominal tanpa batas", () => {
    expect(periksaBayar(depositKosong(3), 90_000_000).nominal).toBeUndefined();
  });

  it("meminta bank dan nomor referensi sesuai metode", () => {
    expect(periksaBayar(transfer, 150_000)).toMatchObject({ bank: expect.any(String), noRef: expect.any(String) });
    const qris = periksaBayar({ ...transfer, metode: "QRIS" }, 150_000);
    expect(qris.bank).toBeUndefined();
    expect(qris.noRef).toBeDefined();
  });

  it("menyebut isian salah yang paling atas lebih dulu", () => {
    expect(medanPertamaSalah(periksaBayar(transfer, 0))).toBe("nominal");
    expect(medanPertamaSalah(periksaBayar(transfer, 1_000))).toBe("bank");
    expect(medanPertamaSalah(periksaBayar({ ...transfer, bank: "BCA" }, 1_000))).toBe("noRef");
  });
});

describe("susunKiriman", () => {
  it("mengirim bank dan referensi hanya untuk metode yang memakainya", () => {
    const isian = { ...transfer, bank: "BCA", noRef: " 778 ", catatan: "  " };
    const tujuan = { nominal: 150_000, kategori: "Pembayaran" as const, shiftId: SHIFT };
    expect(susunKiriman(isian, tujuan)).toMatchObject({ bank: "BCA", noRef: "778", catatan: undefined, source: "Quick" });
    expect(susunKiriman({ ...isian, metode: "Tunai" }, tujuan)).toMatchObject({ bank: undefined, noRef: undefined });
  });

  it("tidak menandai deposit sebagai pembayaran cepat", () => {
    const kiriman = susunKiriman(depositKosong(3), { nominal: 1_000_000, kategori: "Deposit", shiftId: SHIFT });
    expect(kiriman).toMatchObject({ source: undefined, kategori: "Deposit", shiftId: SHIFT });
  });
});

describe("isian", () => {
  it("mengosongkan bank dan referensi saat metode diganti", () => {
    expect({ ...transfer, bank: "BCA", noRef: "778", ...pilihMetode("EDC") }).toMatchObject({ metode: "EDC", bank: "", noRef: "" });
  });

  it("memakai saran sampai nominalnya diubah, dan tetap kosong sesudah dihapus", () => {
    expect(nominalBerlaku(BAYAR_KOSONG, 5_250_000)).toBe(5_250_000);
    expect(nominalBerlaku({ ...BAYAR_KOSONG, nominal: "2000000" }, 5_250_000)).toBe(2_000_000);
    expect(nominalBerlaku({ ...BAYAR_KOSONG, nominal: "" }, 5_250_000)).toBe(0);
  });

  it("membaca nominal dari teks berformat", () => {
    expect(keNominal("Rp 1.250.000")).toBe(1_250_000);
    expect(keNominal("")).toBe(0);
  });
});
