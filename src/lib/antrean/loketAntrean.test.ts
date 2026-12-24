import { describe, expect, it } from "vitest";
import { formatNomor, hurufKosong, namaLoket, rapikanHuruf } from "./loketAntrean";

describe("nomor struk", () => {
  it("dua angka, tidak terpotong sesudah 99", () => {
    expect([formatNomor("A", 1), formatNomor("B", 12), formatNomor("JAN", 103)]).toEqual(["A-01", "B-12", "JAN-103"]);
  });

  it("huruf baru mengisi yang kosong, lalu AA sesudah Z", () => {
    expect(hurufKosong([])).toBe("A");
    expect(hurufKosong(["A", "C"])).toBe("B");
    const abjad = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
    expect(hurufKosong(abjad)).toBe("AA");
    expect(hurufKosong([...abjad, "AA"])).toBe("AB");
    const sampaiEZ = ["A", "B", "C", "D", "E"].flatMap((depan) => abjad.map((h) => depan + h));
    expect(hurufKosong([...abjad, ...sampaiEZ])).toBe("FB");
  });

  it("nama loket mengikuti layanannya", () => {
    expect([namaLoket("Admisi", 1), namaLoket("Farmasi", 2)]).toEqual(["Loket 1", "Loket farmasi 2"]);
  });

  it("ketikan huruf dirapikan", () => {
    expect([rapikanHuruf("a"), rapikanHuruf("1b-c d"), rapikanHuruf("9")]).toEqual(["A", "BC", ""]);
  });
});
