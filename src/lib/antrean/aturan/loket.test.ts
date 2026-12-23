import { describe, expect, it } from "vitest";
import type { KelompokPasien } from "@/lib/schemas/antrean/nilai";
import { pilihLoket, type CalonLoket } from "./loket";

const loket = (id: string, kelompok: string[], menunggu: number, lain: Partial<CalonLoket> = {}): CalonLoket => ({
  id,
  huruf: id,
  kelompok,
  poli: [],
  menunggu,
  buka: true,
  ...lain,
});
const tutup = { buka: false };
const pilih = (calon: CalonLoket[], kelompok: KelompokPasien, poliId: string | null = null) =>
  pilihLoket(calon, { kelompok, poliId })?.id ?? null;

describe("pilihLoket", () => {
  it("memilih antrean terpendek di antara loket yang melayani kelompoknya", () => {
    expect(pilih([loket("A", ["BPJS"], 5), loket("B", ["BPJS"], 2), loket("C", ["Umum"], 0)], "BPJS")).toBe("B");
  });

  it("jumlah sama → loket yang urutannya lebih dulu", () => {
    expect(pilih([loket("A", ["Umum"], 1), loket("B", ["Umum"], 1)], "Umum")).toBe("A");
  });

  it("tanpa loket kelompok itu, loket khusus prioritas dipakai paling akhir", () => {
    expect(pilih([loket("P", ["Prioritas"], 0), loket("A", ["BPJS"], 9)], "Umum")).toBe("A");
    expect(pilih([loket("P", ["Prioritas"], 0)], "Umum")).toBe("P");
    expect(pilih([], "Umum")).toBeNull();
  });

  it("loket yang sudah dibuka didahulukan walau antreannya lebih panjang", () => {
    const calon = [loket("A", ["BPJS"], 6), loket("B", ["BPJS"], 0, tutup), loket("P", ["Prioritas"], 0, tutup)];
    expect(pilih(calon, "BPJS")).toBe("A");
    expect(pilih(calon, "Prioritas")).toBe("A");
  });

  it("belum ada loket yang dibuka → tetap menurut kelompok dan antrean terpendek", () => {
    const calon = [loket("A", ["BPJS"], 3, tutup), loket("B", ["BPJS"], 1, tutup), loket("C", ["Umum"], 0, tutup)];
    expect(pilih(calon, "BPJS")).toBe("B");
  });

  it("pasien yang polinya sudah diketahui diarahkan ke pos yang melayani poli itu", () => {
    const calon = [
      loket("A", ["BPJS"], 0, { poli: ["mata"] }),
      loket("B", ["BPJS"], 4, { poli: ["jantung"] }),
      loket("C", ["Umum"], 1, { poli: ["jantung"] }),
    ];
    expect(pilih(calon, "BPJS", "jantung")).toBe("B");
    expect(pilih(calon, "BPJS")).toBe("A");
    expect(pilih(calon, "BPJS", "saraf")).toBe("A");
  });

  it("pos yang melayani polinya tetapi belum dibuka kalah dari loket yang sudah dibuka", () => {
    const calon = [loket("A", ["Umum"], 3), loket("B", ["BPJS"], 0, { poli: ["jantung"], buka: false })];
    expect(pilih(calon, "BPJS", "jantung")).toBe("A");
  });
});
