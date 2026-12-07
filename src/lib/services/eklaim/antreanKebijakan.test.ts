import { describe, expect, it } from "vitest";
import type { EklaimError } from "@/lib/eklaim/server/errors";
import { MAKS_PERCOBAAN, intervalAntreanMs, jedaUlangMs, keputusanGalat, keputusanTerkirim, kirimStatusDari } from "./antreanKebijakan";

const MENIT = 60_000;
const transport = (kode: "TIMEOUT" | "JARINGAN" | "HTTP" | "SERVER" | "CIRCUIT_OPEN"): EklaimError => ({ jenis: "transport", kode, kelas: "transport", pesan: "x" });
const bisnis = (kode: string, kelas: EklaimError["kelas"] = "lain"): EklaimError => ({ jenis: "bisnis", kode, kelas, pesan: "x", pesanAsli: "x" });

describe("jedaUlangMs", () => {
  it("bertambah dua kali lipat dari 1 menit dan berhenti di 60 menit", () => {
    expect(jedaUlangMs(1)).toBe(MENIT);
    expect(jedaUlangMs(2)).toBe(2 * MENIT);
    expect(jedaUlangMs(4)).toBe(8 * MENIT);
    expect(jedaUlangMs(9)).toBe(60 * MENIT);
  });
});

describe("keputusanGalat", () => {
  it("timeout diulang, dihitung, dan dicek dulu sebelum kirim lagi", () => {
    const k = keputusanGalat(transport("TIMEOUT"), 0);
    expect(k).toMatchObject({ status: "menunggu", percobaan: 1, perluCek: true, jedaMs: MENIT, hentikanTick: true });
  });

  it("E2029 (pusat data tidak terjangkau) diulang seperti transport", () => {
    expect(keputusanGalat(bisnis("E2029", "transport"), 2)).toMatchObject({ status: "menunggu", percobaan: 3, hentikanTick: true });
  });

  it("ditahan sesudah batas percobaan", () => {
    const k = keputusanGalat(transport("JARINGAN"), MAKS_PERCOBAAN - 1);
    expect(k.status).toBe("ditahan");
    expect(k.jedaMs).toBeNull();
    expect(k.percobaan).toBe(MAKS_PERCOBAAN);
  });

  it("sirkuit terbuka tidak menghitung percobaan", () => {
    expect(keputusanGalat(transport("CIRCUIT_OPEN"), 3)).toMatchObject({ status: "menunggu", percobaan: 3, perluCek: false, hentikanTick: true });
  });

  it("konfigurasi menahan entri dan menghentikan tick", () => {
    const e: EklaimError = { jenis: "konfigurasi", kode: "KUNCI", kelas: "konfigurasi", pesan: "x" };
    expect(keputusanGalat(e, 0)).toMatchObject({ status: "ditahan", hentikanTick: true });
  });

  it("mode konektor beda → gagal untuk klaim itu saja", () => {
    const e: EklaimError = { jenis: "konfigurasi", kode: "MODE", kelas: "konfigurasi", pesan: "beda" };
    expect(keputusanGalat(e, 0)).toMatchObject({ status: "gagal", hentikanTick: false, keterangan: "beda" });
  });

  it("galat bisnis lain tidak diulang", () => {
    expect(keputusanGalat(bisnis("E2011", "tahap"), 0)).toMatchObject({ status: "gagal", jedaMs: null, hentikanTick: false });
  });

  it("respons di luar kontrak ditahan dan dicek ulang", () => {
    const e: EklaimError = { jenis: "kontrak", kode: "KONTRAK", kelas: "lain", pesan: "x" };
    expect(keputusanGalat(e, 0)).toMatchObject({ status: "ditahan", perluCek: true, hentikanTick: false });
  });
});

describe("keputusanTerkirim", () => {
  it("lengkap → null (berhasil)", () => {
    expect(keputusanTerkirim({ kemkes: true, bpjs: true }, 0)).toBeNull();
  });

  it("sebagian → diulang dan menyebut pusat data yang belum", () => {
    const k = keputusanTerkirim({ kemkes: true, bpjs: false }, 0);
    expect(k).toMatchObject({ status: "menunggu", perluCek: true, percobaan: 1 });
    expect(k?.keterangan).toContain("BPJS");
    expect(k?.keterangan).not.toContain("Kemenkes dan");
  });
});

describe("kirimStatusDari", () => {
  it("memetakan status antrean ke status kirim klaim", () => {
    expect(kirimStatusDari("menunggu")).toBe("antre");
    expect(kirimStatusDari("diproses")).toBe("antre");
    expect(kirimStatusDari("ditahan")).toBe("ditahan");
    expect(kirimStatusDari("berhasil")).toBe("terkirim");
    expect(kirimStatusDari("gagal")).toBe("gagal");
    expect(kirimStatusDari("dibatalkan")).toBe("belum");
  });
});

describe("intervalAntreanMs", () => {
  it("bawaan 60 detik, 0 mematikan, minimal 15 detik", () => {
    expect(intervalAntreanMs({})).toBe(60_000);
    expect(intervalAntreanMs({ EKLAIM_ANTREAN_INTERVAL_MS: "0" })).toBe(0);
    expect(intervalAntreanMs({ EKLAIM_ANTREAN_INTERVAL_MS: "1000" })).toBe(15_000);
    expect(intervalAntreanMs({ EKLAIM_ANTREAN_INTERVAL_MS: "abc" })).toBe(0);
  });
});
