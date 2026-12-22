import { describe, expect, it } from "vitest";
import { MAKS_PERCOBAAN, intervalKirimMs, jedaUlangMs, kirimAwal, sesudahGagal, type KeadaanLapor } from "./kirim";

const KINI = new Date("2026-12-23T02:00:00.000Z");
const lapor = (ubah: Partial<KeadaanLapor> = {}): KeadaanLapor => ({
  sumber: "Onsite",
  didaftarkanAt: null,
  poliId: "poli",
  dokterId: "dokter",
  tasks: [],
  ...ubah,
});

describe("kirimAwal", () => {
  it("tertahan selama poli atau dokter belum dipilih", () => {
    expect(kirimAwal(lapor({ poliId: null }), false)).toBe("tertahan");
    expect(kirimAwal(lapor({ dokterId: null }), false)).toBe("tertahan");
    expect(kirimAwal(lapor(), false)).toBe("menunggu");
  });

  it("pembatalan hanya dikirim bila antrean sudah dikenal BPJS", () => {
    expect(kirimAwal(lapor(), true)).toBe("dilewati");
    expect(kirimAwal(lapor({ didaftarkanAt: KINI }), true)).toBe("menunggu");
    expect(kirimAwal(lapor({ sumber: "MJKN", poliId: null }), true)).toBe("menunggu");
    expect(kirimAwal(lapor({ tasks: [{ kirim: "diproses" }] }), true)).toBe("menunggu");
  });
});

describe("pengiriman ulang", () => {
  it("jeda berlipat dua sampai batas 30 menit", () => {
    expect([1, 2, 3, 10].map((n) => jedaUlangMs(n) / 60_000)).toEqual([1, 2, 4, 30]);
  });

  it("berhenti pada penolakan atau percobaan terakhir", () => {
    expect(sesudahGagal(0, true, KINI)).toMatchObject({ kirim: "menunggu", percobaan: 1 });
    expect(sesudahGagal(0, false, KINI).kirim).toBe("gagal");
    expect(sesudahGagal(MAKS_PERCOBAAN - 1, true, KINI).kirim).toBe("gagal");
  });

  it("interval: kosong = bawaan, nol atau tidak terbaca = mati, terlalu cepat dinaikkan", () => {
    expect(intervalKirimMs(undefined)).toBe(30_000);
    expect(intervalKirimMs("0")).toBe(0);
    expect(intervalKirimMs("abc")).toBe(0);
    expect(intervalKirimMs("500")).toBe(10_000);
  });
});
