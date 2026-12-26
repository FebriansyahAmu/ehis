import { describe, expect, it } from "vitest";
import { alergiObat, matchAlergiObatRef, mergeAlergiRefs, type AlergiObatRef } from "./cocokAlergi";

const alergi = (allergen: string, bzaKode?: string): AlergiObatRef => ({ allergen, reactions: [], bzaKode });
const dasar = (nama: string, allergen: string, zatAktif?: string[], bza?: string) =>
  alergiObat({ nama, zatAktif }, [alergi(allergen, bza)])[0]?.dasar ?? null;

describe("alergiObat", () => {
  it.each([
    ["Ampisilin 1 g", "Penisilin"],
    ["Amoxicillin 500 mg", "Alergi penisilin (urtikaria)"],
    ["Ampicillin 1 g", "Amoksisilin"],
    ["Kotrimoksazol 480 mg", "Sulfa"],
    ["Ketorolac 30 mg", "Ibuprofen"],
    ["Ibuprofen 400 mg", "Obat sulfa dan aspirin"],
    ["Fenoksimetilpenisilin 250 mg", "Amoxicillin"],
    ["Sulfadiazin 500 mg", "Kotrimoksazol"],
  ])("%s ditandai untuk alergi %s karena satu golongan", (nama, allergen) => {
    expect(dasar(nama, allergen)).toBe("golongan");
  });

  it("nama yang sama dan kode zat aktif yang sama ditandai sebagai zat yang sama", () => {
    expect(dasar("Ibuprofen 400 mg", "ibuprofen")).toBe("zat");
    expect(dasar("Norvask 10 mg", "Amlodipine", ["91000101"], "91000101")).toBe("zat");
    expect(dasar("Asam Mefenamat 500 mg", "Alergi asam mefenamat")).toBe("zat");
    expect(dasar("Ceftriaxone 1 g", "ceftriaxon")).toBe("zat");
    expect(dasar("Magnesium Sulfat 40%", "Magnesium sulfat")).toBe("zat");
  });

  it.each([
    ["Morfin sulfat 10 mg", "Sulfa"],
    ["Atropin sulfat 0,25 mg", "Alergi sulfa"],
    ["Magnesium sulfat 40%", "Sulfonamida"],
    ["Asam folat 1 mg", "Asam mefenamat"],
    ["Natrium bikarbonat", "Natrium diklofenak"],
    ["Vitamin C 500 mg", "Vitamin K"],
    ["Morfin sulfat 10 mg", "Magnesium sulfat"],
  ])("%s tidak ditandai untuk alergi %s", (nama, allergen) => {
    expect(dasar(nama, allergen)).toBeNull();
  });

  it("obat lain tidak ditandai", () => {
    expect(dasar("Paracetamol 500 mg", "Penisilin")).toBeNull();
    expect(dasar("Ceftriaxone 1 g", "Penisilin")).toBeNull();
    expect(dasar("Parecoxib 40 mg", "Udang")).toBeNull();
  });

  it("zat yang sama didahulukan dari satu golongan", () => {
    const hasil = alergiObat({ nama: "Ibuprofen 400 mg" }, [alergi("Aspirin"), alergi("Ibuprofen")]);
    expect(hasil.map((h) => [h.alergi.allergen, h.dasar])).toEqual([["Ibuprofen", "zat"], ["Aspirin", "golongan"]]);
    expect(matchAlergiObatRef("Ibuprofen 400 mg", [alergi("Aspirin"), alergi("Ibuprofen")])?.allergen).toBe("Ibuprofen");
  });
});

describe("mergeAlergiRefs", () => {
  it("menyatukan nama yang sama dan membuang yang kosong", () => {
    expect(mergeAlergiRefs([alergi("Aspirin")], [alergi(" aspirin "), alergi(""), alergi("Sulfa")]).map((a) => a.allergen)).toEqual(["Aspirin", "Sulfa"]);
  });
});
