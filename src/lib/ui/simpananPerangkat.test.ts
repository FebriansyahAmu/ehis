import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeSimpananPerangkat, uraikanJson } from "./simpananPerangkat";

interface Contoh {
  lebar: number;
  nyala: boolean;
}

const KUNCI = "uji.simpanan";
const uraikan = (mentah: string | null): Contoh => {
  const isi = uraikanJson(mentah);
  return { lebar: typeof isi.lebar === "number" ? isi.lebar : 80, nyala: isi.nyala !== false };
};

describe("simpanan per perangkat", () => {
  let tersimpan: Map<string, string>;
  let dariTabLain: (kunci: string, isi: string) => void;

  beforeEach(() => {
    tersimpan = new Map();
    const pendengar: ((e: { key: string; newValue: string }) => void)[] = [];
    dariTabLain = (key, newValue) => pendengar.forEach((p) => p({ key, newValue }));
    vi.stubGlobal("localStorage", {
      getItem: (kunci: string) => tersimpan.get(kunci) ?? null,
      setItem: (kunci: string, isi: string) => void tersimpan.set(kunci, isi),
    });
    vi.stubGlobal("window", {
      addEventListener: (_: string, p: (e: { key: string; newValue: string }) => void) => void pendengar.push(p),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("membaca isi tersimpan, dan isi rusak memakai bawaan", () => {
    tersimpan.set(KUNCI, '{"lebar":58}');
    expect(makeSimpananPerangkat(KUNCI, uraikan).baca()).toEqual({ lebar: 58, nyala: true });
    tersimpan.set(KUNCI, "{rusak");
    expect(makeSimpananPerangkat(KUNCI, uraikan).baca()).toEqual({ lebar: 80, nyala: true });
  });

  it("perubahan tersimpan utuh dan diberitahukan", () => {
    const simpanan = makeSimpananPerangkat(KUNCI, uraikan);
    let berubah = 0;
    const berhenti = simpanan.langganan(() => (berubah += 1));
    simpanan.ubah({ nyala: false });
    expect(simpanan.baca()).toEqual({ lebar: 80, nyala: false });
    expect(tersimpan.get(KUNCI)).toBe('{"lebar":80,"nyala":false}');
    berhenti();
    simpanan.ubah({ lebar: 58 });
    expect(berubah).toBe(1);
  });

  it("mengikuti perubahan dari tab lain, juga saat tidak ada yang memakainya", () => {
    const simpanan = makeSimpananPerangkat(KUNCI, uraikan);
    simpanan.langganan(() => {})();
    dariTabLain("kunci.lain", '{"lebar":1}');
    expect(simpanan.baca().lebar).toBe(80);
    dariTabLain(KUNCI, '{"lebar":58}');
    expect(simpanan.baca().lebar).toBe(58);
  });

  it("tetap berlaku di halaman ini saat penyimpanan peramban diblokir", () => {
    const blokir = () => {
      throw new Error("diblokir");
    };
    vi.stubGlobal("localStorage", { getItem: blokir, setItem: blokir });
    const peringatan = vi.spyOn(console, "warn").mockImplementation(() => {});
    const simpanan = makeSimpananPerangkat(KUNCI, uraikan);
    simpanan.ubah({ lebar: 58 });
    expect(simpanan.baca()).toEqual({ lebar: 58, nyala: true });
    peringatan.mockRestore();
  });
});
