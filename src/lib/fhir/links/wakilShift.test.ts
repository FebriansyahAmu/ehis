import { describe, expect, it } from "vitest";
import { wakilShift, type RuangRawat } from "./wakilShift";

const jam = (teks: string) => new Date(`2027-01-01T${teks}:00.000Z`);
const baris = (id: string, pada: string, terisi = 10, ditarikAt: Date | null = null, ditimbang = false) =>
  ({ id, waktuObservasi: jam(pada), ditarikAt, terisi, ditimbang });
const ICU: RuangRawat = { mulai: jam("06:00"), selesai: null, intensif: true };
const BANGSAL: RuangRawat = { mulai: null, selesai: jam("06:00"), intensif: false };
const pilih = (daftar: ReturnType<typeof baris>[], ruang: RuangRawat[] = [BANGSAL, ICU]) =>
  wakilShift(daftar, ruang, { dinas: (w) => (w.getUTCHours() < 14 ? "pagi" : "siang"), kelengkapan: (b) => b.terisi, wajib: (b) => b.ditimbang }).map((b) => b.id);

describe("tanda vital yang dikirim ke SATUSEHAT", () => {
  it("satu per shift selama di ruang intensif, semuanya di bangsal", () => {
    expect(pilih([baris("a", "02:00"), baris("b", "04:00"), baris("c", "07:00"), baris("d", "08:00"), baris("e", "15:00")])).toEqual(["a", "b", "c", "e"]);
  });

  it("memilih yang paling lengkap, dan yang lebih dulu bila sama", () => {
    expect(pilih([baris("a", "07:00", 4), baris("b", "08:00", 9), baris("c", "09:00", 9)])).toEqual(["b"]);
  });

  it("baris baru yang sama lengkapnya tidak mengganti yang sudah terkirim", () => {
    const awal = [baris("a", "07:00")];
    expect(pilih(awal)).toEqual(["a"]);
    expect(pilih([...awal, baris("b", "08:00")])).toEqual(["a"]);
  });

  it("yang ditarik tetap ikut supaya ditandai salah, dan tidak menjadi wakil", () => {
    expect(pilih([baris("a", "07:00", 10, jam("09:00")), baris("b", "08:00")])).toEqual(["a", "b"]);
  });

  it("berat badan yang ditimbang terpisah tetap dikirim", () => {
    expect(pilih([baris("a", "07:00"), baris("b", "08:00", 0, null, true), baris("c", "09:00")])).toEqual(["a", "b"]);
  });

  it("pasien tanpa ruang intensif dikirim semua", () => {
    expect(pilih([baris("a", "07:00"), baris("b", "08:00")], [{ ...ICU, intensif: false }])).toEqual(["a", "b"]);
  });
});
