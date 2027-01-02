import { describe, expect, it } from "vitest";
import { artiLaju, tulisBelumTercatat, tulisLaju } from "./teksCairan";

const laju = { pada: "", jam: 1.95, perKgJam: 0.4166, kurangJam: 6.9, kurang: true };

describe("teks cairan di lembar pantau", () => {
  it("laju urine dan artinya", () => {
    expect(tulisLaju(laju)).toBe("0,4");
    expect(artiLaju(laju)).toBe("Kurang dari 0,5 selama 6 jam berturut-turut");
    expect(artiLaju({ ...laju, kurang: false })).toBe("Rata-rata 2 jam sejak catatan urine sebelumnya");
  });

  it("terapi yang belum tercatat", () => {
    expect(tulisBelumTercatat({ jenis: "Infus", diberikan: 1450, tercatat: 0 })).toBe("Infus yang masuk sekitar 1.450 mL menurut kecepatannya, belum ada yang tercatat.");
    expect(tulisBelumTercatat({ jenis: "Transfusi", diberikan: 490, tercatat: 250 })).toBe("Transfusi 490 mL sudah selesai, baru 250 mL yang tercatat.");
    expect(tulisBelumTercatat({ jenis: "Transfusi", diberikan: null, tercatat: 0 })).toBe("Transfusi sudah selesai, belum ada yang tercatat.");
    expect(tulisBelumTercatat({ jenis: "Obat", nama: ["Meropenem", "Norepinefrin"] })).toBe("Volume cairan obat infus belum diisi: Meropenem, Norepinefrin.");
  });
});
