import { describe, expect, it } from "vitest";
import { toFhirNutritionOrder, type LocalInstruksiDiet } from "./nutrition";

const refs = { patient: { ihsId: "P1", nama: "Pasien" }, encounter: { ihsId: "E1", display: "Kunjungan" } };
const dasar: LocalInstruksiDiet = {
  id: "n1",
  waktuMulai: new Date("2026-12-13T01:00:00Z"),
  puasa: false,
  alasanPuasa: null,
  jenisDiet: ["dm", "rendah_garam"],
  jenisDietLain: null,
  bentuk: "lunak",
  rute: "oral",
  enteral: null,
  frekuensiUtama: 3,
  frekuensiSelingan: 2,
  target: { energi: 1800, protein: 60, natrium: null },
  pantangan: "Durian",
  instruksi: null,
  statusAkhir: null,
  berakhirAt: null,
};

type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("toFhirNutritionOrder", () => {
  it("instruksi oral berlaku → active/order dengan kode diet, bentuk, dan target", () => {
    const r = toFhirNutritionOrder(dasar, refs, { ihsId: "PR1", nama: "dr. A" }) as J;
    expect(r.status).toBe("active");
    expect(r.intent).toBe("order");
    expect(r.dateTime).toBe("2026-12-13T08:00:00+07:00");
    expect(r.orderer.reference).toBe("Practitioner/PR1");
    expect(r.oralDiet.type.map((t: J) => t.coding[0].code)).toEqual(["OV000370", "386619000"]);
    expect(r.oralDiet.texture[0].modifier.coding[0].code).toBe("228059003");
    expect(r.oralDiet.nutrient).toHaveLength(2);
    expect(r.oralDiet.nutrient[0].amount).toMatchObject({ value: 1800, code: "kcal" });
    expect(r.oralDiet.schedule[0].repeat).toMatchObject({ frequency: 5, periodUnit: "d" });
    expect(r.note[0].text).toContain("Durian");
    expect(r.enteralFormula).toBeUndefined();
  });

  it("status akhir dipetakan: diganti → completed, dihentikan → revoked", () => {
    expect((toFhirNutritionOrder({ ...dasar, statusAkhir: "diganti" }, refs) as J).status).toBe("completed");
    expect((toFhirNutritionOrder({ ...dasar, statusAkhir: "dihentikan" }, refs) as J).status).toBe("revoked");
  });

  it("puasa → tanpa jenis diet & bentuk, alasan di instruction", () => {
    const r = toFhirNutritionOrder({ ...dasar, puasa: true, alasanPuasa: "Pra operasi", target: {} }, refs) as J;
    expect(r.oralDiet.type).toBeUndefined();
    expect(r.oralDiet.texture).toBeUndefined();
    expect(r.oralDiet.instruction).toBe("Puasa: Pra operasi");
  });

  it("enteral saja → enteralFormula dengan volume harian, tanpa oralDiet", () => {
    const r = toFhirNutritionOrder(
      { ...dasar, rute: "enteral", bentuk: null, jenisDiet: [], target: {}, enteral: { jalur: "ngt", formula: "Formula standar", volumeMl: 200, frekuensi: 6 } },
      refs,
    ) as J;
    expect(r.oralDiet).toBeUndefined();
    expect(r.enteralFormula.baseFormulaProductName).toBe("Formula standar");
    expect(r.enteralFormula.routeofAdministration.text).toBe("NGT");
    expect(r.enteralFormula.maxVolumeToDeliver.value).toBe(1200);
    expect(r.orderer).toBeUndefined();
  });
});
