import { describe, expect, it } from "vitest";
import { hasilTerakhir } from "@/lib/farmasi/klinis/hasilTerakhir";
import { ANGKA } from "@/lib/intensif/kriteria/parameter";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { CreateLabTestInput } from "@/lib/schemas/master/labTest";
import { LAB_INTENSIF_SEED } from "./labIntensifSeed";

const PARAMETER = LAB_INTENSIF_SEED.flatMap((t) => t.parameters);

describe("pemeriksaan lab untuk kriteria intensif", () => {
  it("lolos aturan Katalog Laboratorium, termasuk kode LOINC", () => {
    LAB_INTENSIF_SEED.forEach((tes) => expect(galatIsian(CreateLabTestInput.safeParse(tes))).toEqual({}));
  });

  it("menempatkan batas kritis di luar rentang rujukan", () => {
    PARAMETER.forEach(({ nama, rujukan: [r], criticalLow, criticalHigh }) => {
      if (criticalLow !== undefined) expect(criticalLow, nama).toBeLessThan(r.low);
      if (criticalHigh !== undefined) expect(criticalHigh, nama).toBeGreaterThan(r.high);
    });
  });

  it("memakai nama dan satuan yang dikenali kriteria intensif", () => {
    const lab = PARAMETER.map(({ nama, satuan }) => ({ asal: "Lab" as const, nama, satuan, nilai: "1", waktu: "2026-12-31T00:00:00Z", spesimen: null }));
    const dicari = [["pH", "ph"], ["pCO2", "paco2"], ["pO2", "pao2"], ["FiO2", "fio2"], ["Laktat", "laktat"], ["Kalsium ion", "kalsiumIon"]] as const;
    dicari.forEach(([nama, id]) => {
      expect(hasilTerakhir([{ id, nama, satuan: ANGKA[id].satuan }], { lab, vital: null }), nama).toMatchObject([{ satuanSama: true }]);
    });
  });
});
