import { describe, expect, it } from "vitest";
import type { KunciSyarat, Syarat } from "@/lib/intensif/keluar";
import type { MutasiDTO } from "@/lib/schemas/mutasi";
import { langkahBerikut, susunLangkah } from "./susunLangkah";

const syarat = (selesai: Partial<Record<KunciSyarat, boolean>>): Syarat[] =>
  (["penilaian", "obat", "alat", "lembar"] as const).map((kunci) => ({ kunci, wajib: true, selesai: selesai[kunci] ?? false, ket: `${kunci} ${selesai[kunci] ? "beres" : "kurang"}` }));

const pindah = { ke: { ruanganNama: "Melati", bedKode: "M-3" } } as MutasiDTO;

describe("susunLangkah", () => {
  it("mengunci lembar transfer dan serah terima sampai tujuannya dipilih", () => {
    expect(susunLangkah(syarat({}), null).filter((l) => l.terkunci).map((l) => l.kunci)).toEqual(["lembar", "serah"]);
    expect(susunLangkah(syarat({}), pindah).some((l) => l.terkunci)).toBe(false);
  });

  it("menulis tujuan lengkap dengan bednya", () => {
    expect(susunLangkah(syarat({}), pindah)[1]).toMatchObject({ no: 2, selesai: true, ket: "Melati, bed M-3" });
  });

  it("hanya menyebut obat atau alat yang belum beres", () => {
    expect(susunLangkah(syarat({ obat: true }), null)[2]).toMatchObject({ selesai: false, ket: "alat kurang" });
    expect(susunLangkah(syarat({ obat: true, alat: true }), null)[2]).toMatchObject({ selesai: true, ket: "obat beres. alat beres" });
  });
});

describe("langkahBerikut", () => {
  it("membuka langkah pertama yang belum selesai", () => {
    expect(langkahBerikut(susunLangkah(syarat({ penilaian: true }), null), null)).toBe("tujuan");
  });

  it("maju dari langkah yang baru disimpan, walaupun langkah sebelumnya belum selesai", () => {
    expect(langkahBerikut(susunLangkah(syarat({}), pindah), "tujuan")).toBe("obat");
  });

  it("kembali ke langkah yang terlewat", () => {
    expect(langkahBerikut(susunLangkah(syarat({ obat: true, alat: true }), null), "obat")).toBe("kesiapan");
  });
});
