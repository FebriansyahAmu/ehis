import { describe, expect, it } from "vitest";
import { tandaBmhp, tandaObat } from "./tanda";

const BIASA = { isHAM: false, isLASA: false, isColdChain: false, isFormularium: true, golongan: "Keras_G" };

describe("penanda obat", () => {
  it("obat biasa di formularium tidak bertanda", () => {
    expect(tandaObat(BIASA)).toEqual([]);
    expect(tandaObat({ ...BIASA, golongan: null })).toEqual([]);
  });

  it("mengenali semua golongan narkotika dan psikotropika", () => {
    expect(tandaObat({ ...BIASA, golongan: "Narkotika_II" })).toEqual(["narkotika"]);
    expect(tandaObat({ ...BIASA, golongan: "Psikotropika_IV" })).toEqual(["psikotropika"]);
  });

  it("mengurutkan dari yang paling berisiko", () => {
    expect(tandaObat({ isHAM: true, isLASA: true, isColdChain: true, isFormularium: false, golongan: "Narkotika_I" })).toEqual([
      "ham", "narkotika", "lasa", "suhuDingin", "luarFormularium",
    ]);
  });
});

describe("penanda BMHP", () => {
  it("menandai implan dan steril", () => {
    expect(tandaBmhp({ isImplan: true, isSteril: true })).toEqual(["implan", "steril"]);
    expect(tandaBmhp({ isImplan: false, isSteril: false })).toEqual([]);
  });
});
