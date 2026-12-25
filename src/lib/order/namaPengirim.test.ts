import { describe, expect, it } from "vitest";
import { namaPengirim, pengirimDanDpjp } from "./namaPengirim";

describe("nama pengirim order", () => {
  it("menyebut DPJP bila yang membuat order orang lain", () => {
    expect(namaPengirim({ penulis: "Ns. Rina", dpjp: "dr. Budi, Sp.PD" })).toBe("Ns. Rina · DPJP dr. Budi, Sp.PD");
  });

  it("cukup satu nama bila DPJP sendiri yang membuatnya atau belum ada DPJP", () => {
    expect(namaPengirim({ penulis: "dr. Budi", dpjp: "dr. Budi" })).toBe("dr. Budi");
    expect(namaPengirim({ penulis: "dr. Budi", dpjp: null })).toBe("dr. Budi");
  });

  it("menawarkan pengirim dan DPJP sebagai dua orang yang berbeda", () => {
    expect(pengirimDanDpjp({ penulis: "Ns. Rina", dpjp: "dr. Budi" })).toEqual(["Ns. Rina", "dr. Budi"]);
    expect(pengirimDanDpjp({ penulis: "dr. Budi", dpjp: "dr. Budi" })).toEqual(["dr. Budi"]);
    expect(pengirimDanDpjp({ penulis: "dr. Budi", dpjp: null })).toEqual(["dr. Budi"]);
  });
});
