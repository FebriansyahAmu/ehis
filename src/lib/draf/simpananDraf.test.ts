import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buangDrafSubjek, buangDrafTab, daftarDraf, jenisDraf, sebutDraf } from "./simpananDraf";

const PASIEN = { tab: "pasien:26120001" };
const kunjungan = jenisDraf<{ poli: string }>("kunjungan", "Pendaftaran kunjungan");
const penjamin = jenisDraf<{ nama: string }>("penjamin", "Penjamin");

const pasang = vi.fn();
const lepas = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000 });
  vi.stubGlobal("window", { addEventListener: pasang, removeEventListener: lepas });
});

afterEach(() => {
  buangDrafTab(daftarDraf().map((d) => d.tab));
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("draf", () => {
  it("terpisah per jenis dan per subjek", () => {
    kunjungan.tulis("p1", PASIEN, { poli: "Anak" });
    penjamin.tulis("p1", PASIEN, { nama: "Umum" });
    expect(kunjungan.baca("p1")).toMatchObject({ isi: { poli: "Anak" }, pada: 1_000 });
    expect(penjamin.baca("p1")?.isi).toEqual({ nama: "Umum" });
    expect(kunjungan.baca("p2")).toBeNull();
  });

  it("mencatat waktu perubahan terakhir tanpa mengubah daftar", () => {
    kunjungan.tulis("p1", PASIEN, { poli: "Anak" });
    const sebelum = daftarDraf();
    vi.setSystemTime(5_000);
    kunjungan.tulis("p1", PASIEN, { poli: "Mata" });
    expect(kunjungan.baca("p1")).toMatchObject({ isi: { poli: "Mata" }, pada: 5_000 });
    expect(daftarDraf()).toBe(sebelum);
  });

  it("mempertahankan waktu bila dibuka lagi tanpa perubahan isi", () => {
    kunjungan.tulis("p1", PASIEN, { poli: "Anak" });
    vi.setSystemTime(5_000);
    kunjungan.tulis("p1", PASIEN, { poli: "Anak" });
    expect(kunjungan.baca("p1")?.pada).toBe(1_000);
  });

  it("memakai waktu yang diberikan pemanggil", () => {
    kunjungan.tulis("p1", PASIEN, { poli: "Anak" }, 400);
    kunjungan.tulis("p1", PASIEN, { poli: "Mata" }, 400);
    expect(kunjungan.baca("p1")).toMatchObject({ isi: { poli: "Mata" }, pada: 400 });
  });

  it("menyebut pemiliknya bila satu tab memuat beberapa pasien", () => {
    kunjungan.tulis("p1", { tab: "modul:care", pemilik: "SITI" }, { poli: "Anak" });
    penjamin.tulis("p1", PASIEN, { nama: "Umum" });
    expect(daftarDraf().map(sebutDraf)).toEqual(["Pendaftaran kunjungan, SITI", "Penjamin"]);
  });

  it("dibuang bersama subjeknya di semua jenis", () => {
    kunjungan.tulis("k1", PASIEN, { poli: "Anak" });
    penjamin.tulis("k1", PASIEN, { nama: "Umum" });
    penjamin.tulis("k2", PASIEN, { nama: "Umum" });
    buangDrafSubjek("k1");
    expect(daftarDraf().map((d) => d.kunci)).toEqual(["penjamin:k2"]);
  });

  it("ikut berpindah ke tab tempat isian terakhir ditulis", () => {
    kunjungan.tulis("p1", { tab: "modul:registration" }, { poli: "Anak" });
    kunjungan.tulis("p1", { tab: "modul:antrian" }, { poli: "Anak" });
    expect(daftarDraf()).toEqual([{ kunci: "kunjungan:p1", subjek: "p1", tab: "modul:antrian", nama: "Pendaftaran kunjungan" }]);
  });

  it("dibuang bersama tabnya, tab lain tidak tersentuh", () => {
    kunjungan.tulis("p1", PASIEN, { poli: "Anak" });
    penjamin.tulis("k1", PASIEN, { nama: "Umum" });
    kunjungan.tulis("p2", { tab: "pasien:2" }, { poli: "Mata" });
    buangDrafTab(["pasien:uuid", PASIEN.tab]);
    expect(daftarDraf().map((d) => d.kunci)).toEqual(["kunjungan:p2"]);
  });

  it("menahan penutupan halaman hanya selama ada isian", () => {
    kunjungan.tulis("p1", PASIEN, { poli: "Anak" });
    expect(pasang).toHaveBeenCalledWith("beforeunload", expect.any(Function));
    expect(lepas).not.toHaveBeenCalled();
    kunjungan.buang("p1");
    expect(lepas).toHaveBeenCalledWith("beforeunload", pasang.mock.calls[0][1]);
  });
});
