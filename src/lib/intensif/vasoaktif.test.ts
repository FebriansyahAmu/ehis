import { describe, expect, it } from "vitest";
import { daftarVasoaktif } from "./vasoaktif";

const lewat = (rute: string | null, ...nama: string[]) => nama.map((namaObat) => ({ namaObat, rute }));

describe("daftarVasoaktif", () => {
  it("mengenali ejaan Inggris dan Indonesia sebagai zat yang sama", () => {
    expect(daftarVasoaktif(lewat("Intravena", "Norepinephrine 4 mg/4 ml", "Norepinefrin 1 mg/ml", "Noradrenaline"))).toEqual(["Norepinefrin"]);
    expect(daftarVasoaktif(lewat("IV", "Phenylephrine HCl 10 mg", "Dobutamine 250 mg", "Vasopressin 20 IU")))
      .toEqual(["Dobutamin", "Fenilefrin", "Vasopresin"]);
  });

  it("memakai rute dari form resep: infus dihitung, suntikan sekali tidak", () => {
    expect(daftarVasoaktif(lewat("IV Drip", "Norepinephrine 4 mg/4 mL"))).toEqual(["Norepinefrin"]);
    expect(daftarVasoaktif(lewat("IV Bolus", "Epinefrin 1 mg/ml"))).toEqual([]);
  });

  it("tetap mengenali obat yang rutenya belum diisi", () => {
    expect(daftarVasoaktif(lewat(null, "Dopamin 200 mg"))).toEqual(["Dopamin"]);
  });

  it("mengabaikan obat yang tidak lewat vena", () => {
    expect(daftarVasoaktif(lewat("Intramuskular", "Epinefrin 1 mg/ml"))).toEqual([]);
    expect(daftarVasoaktif(lewat("Inhalasi", "Epinephrine 1 mg/ml"))).toEqual([]);
  });

  it("mengabaikan campuran obat bius lokal dan obat lain", () => {
    expect(daftarVasoaktif(lewat("Intravena", "Lidocaine + Epinephrine 2%", "Furosemid 20 mg", "Dopaminergik"))).toEqual([]);
  });
});
