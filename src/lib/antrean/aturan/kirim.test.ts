import { describe, expect, it } from "vitest";
import {
  MAKS_PERCOBAAN,
  intervalKirimMs,
  jedaUlangMs,
  kirimAwal,
  sesudahGagal,
  wajibDilaporkan,
  type KeadaanLapor,
} from "./kirim";

const KINI = new Date("2026-12-23T02:00:00.000Z");
const lapor = (ubah: Partial<KeadaanLapor> = {}): KeadaanLapor => ({
  sumber: "Onsite",
  caraBayar: "Umum",
  didaftarkanAt: null,
  poli: { kodeBpjs: "INT" },
  dokterId: "dokter",
  tasks: [],
  ...ubah,
});

describe("kirimAwal", () => {
  it("tertahan selama poli atau dokter belum dipilih", () => {
    expect(kirimAwal(lapor({ poli: null }), false)).toBe("tertahan");
    expect(kirimAwal(lapor({ dokterId: null }), false)).toBe("tertahan");
    expect(kirimAwal(lapor(), false)).toBe("menunggu");
  });

  it("poli tanpa kode BPJS tidak dilaporkan, kecuali pasiennya BPJS", () => {
    const poli = { kodeBpjs: null };
    expect(kirimAwal(lapor({ poli }), false)).toBe("dilewati");
    expect(kirimAwal(lapor({ poli, dokterId: null }), false)).toBe("dilewati");
    expect(kirimAwal(lapor({ poli, sumber: "MJKN" }), false)).toBe("menunggu");
  });

  it("pasien BPJS di poli yang kode BPJS-nya belum diisi ditahan sampai kodenya ada", () => {
    expect(kirimAwal(lapor({ poli: { kodeBpjs: null }, caraBayar: "BPJS" }), false)).toBe("tertahan");
  });

  it("pembatalan hanya dikirim bila antrean sudah dikenal BPJS", () => {
    expect(kirimAwal(lapor(), true)).toBe("dilewati");
    expect(kirimAwal(lapor({ didaftarkanAt: KINI }), true)).toBe("menunggu");
    expect(kirimAwal(lapor({ sumber: "MJKN", poli: null }), true)).toBe("menunggu");
    expect(kirimAwal(lapor({ tasks: [{ kirim: "diproses" }] }), true)).toBe("menunggu");
  });
});

describe("wajibDilaporkan", () => {
  it.each([
    ["poli berkode BPJS", { kodeBpjs: "INT" }, "Umum", true],
    ["pasien BPJS di poli tanpa kode", { kodeBpjs: null }, "BPJS", true],
    ["pasien umum di poli tanpa kode", { kodeBpjs: null }, "Umum", false],
    ["polinya belum dipilih", null, "Umum", true],
  ] as const)("%s", (_, poli, caraBayar, hasil) => {
    expect(wajibDilaporkan({ poli, caraBayar })).toBe(hasil);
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
