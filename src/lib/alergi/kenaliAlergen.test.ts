import { describe, expect, it } from "vitest";
import { kenaliAlergen, susunKamus } from "./kenaliAlergen";

const AMOKSISILIN = { kode: "91000404", nama: "Amoksisilin" };
const KLAVULANAT = { kode: "91000405", nama: "Asam klavulanat" };
const KODEIN = { kode: "91000500", nama: "Kodein" };
const PARASETAMOL = { kode: "91000101", nama: "Parasetamol" };

const kamus = susunKamus([
  { generik: "Amoksisilin", dagang: "Amoxsan", zat: [AMOKSISILIN] },
  { generik: "Amoksisilin + Asam Klavulanat", dagang: "Augmentin", zat: [AMOKSISILIN, KLAVULANAT] },
  { generik: "Parasetamol + Kodein", dagang: "", zat: [PARASETAMOL, KODEIN] },
  { generik: "Parasetamol", dagang: "Sanmol", zat: [PARASETAMOL] },
  { generik: "Diazepam", dagang: "Valisanbe", zat: [] },
]);

const zat = (allergen: string, kode: string[] = []) => kenaliAlergen(allergen, kode, kamus).namaZat;

describe("mengenali alergen obat", () => {
  it("merek menjadi semua zat aktifnya", () => {
    expect(zat("Amoxsan")).toEqual(["Amoksisilin"]);
    expect(zat("alergi augmentin")).toEqual(["Amoksisilin", "Asam klavulanat"]);
  });

  it("obat yang belum dipetakan ke KFA dikenali dari nama generiknya", () => {
    expect(zat("Valisanbe")).toEqual(["Diazepam"]);
    expect(kenaliAlergen("Diazepam", [], kamus)).toMatchObject({ dikenali: true, zatAktif: [] });
  });

  it("nama generik hanya menjadi zatnya sendiri, bukan pasangan di obat kombinasi", () => {
    expect(zat("Parasetamol")).toEqual(["Parasetamol"]);
    expect(zat("Paracetamol")).toEqual(["Parasetamol"]);
    expect(zat("Kodein")).toEqual(["Kodein"]);
  });

  it("kode zat aktif yang sudah dipilih petugas didahulukan", () => {
    expect(kenaliAlergen("obat merah muda", ["91000101"], kamus)).toEqual({ zatAktif: ["91000101"], namaZat: ["Parasetamol"], dikenali: true });
  });

  it("golongan dikenali tanpa zat aktif, dan nama asing dinyatakan belum dikenali", () => {
    expect(kenaliAlergen("Penisilin", [], kamus).dikenali).toBe(true);
    expect(kenaliAlergen("Obat batuk warung", [], kamus)).toEqual({ zatAktif: [], namaZat: [], dikenali: false });
  });
});
