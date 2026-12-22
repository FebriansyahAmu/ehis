import { describe, expect, it } from "vitest";
import { pilihLoket, type CalonLoket } from "./loket";

const loket = (id: string, kelompok: string[], menunggu: number, buka = true): CalonLoket => ({
  id,
  huruf: id,
  kelompok,
  menunggu,
  buka,
});

describe("pilihLoket", () => {
  it("memilih antrean terpendek di antara loket yang melayani kelompoknya", () => {
    const calon = [loket("A", ["BPJS"], 5), loket("B", ["BPJS"], 2), loket("C", ["Umum"], 0)];
    expect(pilihLoket(calon, "BPJS")?.id).toBe("B");
  });

  it("jumlah sama → loket yang urutannya lebih dulu", () => {
    expect(pilihLoket([loket("A", ["Umum"], 1), loket("B", ["Umum"], 1)], "Umum")?.id).toBe("A");
  });

  it("tanpa loket kelompok itu, loket khusus prioritas dipakai paling akhir", () => {
    expect(pilihLoket([loket("P", ["Prioritas"], 0), loket("A", ["BPJS"], 9)], "Umum")?.id).toBe("A");
    expect(pilihLoket([loket("P", ["Prioritas"], 0)], "Umum")?.id).toBe("P");
    expect(pilihLoket([], "Umum")).toBeNull();
  });

  it("loket yang sudah dibuka didahulukan walau antreannya lebih panjang", () => {
    const calon = [loket("A", ["BPJS"], 6), loket("B", ["BPJS"], 0, false), loket("P", ["Prioritas"], 0, false)];
    expect(pilihLoket(calon, "BPJS")?.id).toBe("A");
    expect(pilihLoket(calon, "Prioritas")?.id).toBe("A");
  });

  it("belum ada loket yang dibuka → tetap menurut kelompok dan antrean terpendek", () => {
    const calon = [loket("A", ["BPJS"], 3, false), loket("B", ["BPJS"], 1, false), loket("C", ["Umum"], 0, false)];
    expect(pilihLoket(calon, "BPJS")?.id).toBe("B");
  });
});
