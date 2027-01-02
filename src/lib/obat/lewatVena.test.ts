import { describe, expect, it } from "vitest";
import { bisaInfus, lewatVena } from "./lewatVena";

describe("obat lewat vena", () => {
  it("rute dari form resep dan dari katalog obat dikenali", () => {
    expect(["IV", "Intravena", "IV Drip", "IV Bolus", "IM", "Oral"].map(lewatVena)).toEqual([true, true, true, true, false, false]);
    expect(["IV", "IV Drip", "IV Bolus"].map(bisaInfus)).toEqual([true, true, false]);
  });
});
