// Uji mapper hasil grouper E-Klaim → grouping_run (C-S04). Masukan di-parse lewat kontrak Zod yang sama dengan
// konektor, jadi angka berupa string ("0.35") dan kunci kosong diuji seperti bentuk kabel aslinya.

import { describe, expect, it } from "vitest";
import { HasilIdrgWs, HasilInacbgWs } from "@/lib/eklaim/server/kontrak";
import { idrgValid, inacbgValid, opsiDariWs, runIdrgDari, runInacbgDari, tarifTakTerbaca } from "./groupingMapper";

const idrg = (v: Record<string, unknown>) => {
  const h = HasilIdrgWs.parse(v);
  return { ...h, drg_code: h.drg_code ?? "" };
};

describe("runIdrgDari", () => {
  it("stage 1: angka string → number, tarif dibulatkan, opsi top-up dipetakan", () => {
    const run = runIdrgDari(
      idrg({
        mdc_number: "10",
        drg_code: "1004121",
        drg_description: "Gangguan endokrin",
        cost_weight: "1.42",
        total_cost_weight: "1.42",
        total_tarif: "7450000.4",
        topup_options: [{ code: "TU-DM01", description: "Luka kronis", tariff: "650000" }, { code: "", description: "kosong" }],
        status_cd: "normal",
        logic_version: "iDRG 1.3",
      }),
    );
    expect(run).toMatchObject({ sistem: "idrg", stage: 1, kodeHasil: "1004121", mdc: "10", costWeight: 1.42, tarif: 7_450_000, valid: true, pilihan: [] });
    expect(run.opsi).toEqual([{ kode: "TU-DM01", deskripsi: "Luka kronis", tarif: 650_000 }]);
  });

  it("stage 2 tanpa topup_options memakai opsi stage 1; pilihan dari `topup`", () => {
    const opsiStage1 = [{ kode: "TU-DM01", deskripsi: "Luka kronis", tarif: 650_000 }];
    const run = runIdrgDari(idrg({ drg_code: "1004121", total_tarif: 8_100_000, topup: [{ code: "TU-DM01" }] }), { stage: 2, opsiStage1 });
    expect(run.stage).toBe(2);
    expect(run.pilihan).toEqual(["TU-DM01"]);
    expect(run.opsi).toEqual(opsiStage1);
  });

  it("kode berawalan 36 = tidak valid (ungroupable, C-E2)", () => {
    expect(runIdrgDari(idrg({ drg_code: "3611199" })).valid).toBe(false);
    expect(idrgValid("0510121")).toBe(true);
  });

  it("tanpa stage eksplisit: ada top-up terpilih → stage 2 (adopsi tarik)", () => {
    expect(runIdrgDari(idrg({ drg_code: "0510121", topup: [{ code: "TU-JT01" }] })).stage).toBe(2);
    expect(runIdrgDari(idrg({ drg_code: "0510121" })).stage).toBe(1);
  });
});

describe("runInacbgDari", () => {
  it("bentuk dev 5.10.9 (teruji 2026-12-08): tarif dari `tariff` tingkat atas, cbg tanpa tarif", () => {
    const h = HasilInacbgWs.parse({
      cbg: { code: "I-4-16-I", description: "ATHEROSKLEROSIS (RINGAN)" },
      kelas: "kelas_3",
      tariff: "1672700",
      status_cd: "normal",
      base_tariff: "1672700",
      special_cmg: [],
      inacbg_version: "5.10.9.202609291001.dev",
      special_cmg_option: [],
    });
    const run = runInacbgDari({ ...h, cbg: { ...h.cbg, code: h.cbg.code ?? "" } });
    expect(run).toMatchObject({ kodeHasil: "I-4-16-I", stage: 1, tarif: 1_672_700, valid: true, pilihan: [], opsi: [] });
    expect(tarifTakTerbaca(run)).toBe(false);
  });

  it("`tariff` tingkat atas = total dari E-Klaim — komponen tambahan tidak dijumlah lagi", () => {
    const h = HasilInacbgWs.parse({
      cbg: { code: "I-4-10-II", description: "Gagal jantung", tariff: "5000000" },
      tariff: "5750000",
      base_tariff: "5000000",
      sub_acute: { code: "SF-1-10-I", description: "ADL Score: 14", tariff: 750_000 },
    });
    expect(runInacbgDari({ ...h, cbg: { ...h.cbg, code: h.cbg.code ?? "" } }).tarif).toBe(5_750_000);
  });

  it("hasil valid tanpa tarif sama sekali → tarif tak terbaca", () => {
    const h = HasilInacbgWs.parse({ cbg: { code: "I-4-16-I", description: "x" } });
    const run = runInacbgDari({ ...h, cbg: { ...h.cbg, code: h.cbg.code ?? "" } });
    expect(run.tarif).toBe(0);
    expect(tarifTakTerbaca(run)).toBe(true);
    expect(tarifTakTerbaca({ valid: false, tarif: 0 })).toBe(false);
  });

  it("bentuk lama: tarif = cbg.tariff + special CMG terpilih; kode X = tidak valid", () => {
    const h = HasilInacbgWs.parse({
      cbg: { code: "K-1-17-I", description: "Prosedur apendiks", tariff: "7120000" },
      special_cmg: [{ code: "SD01", tariff: 500_000 }],
      inacbg_version: "5.10",
    });
    const run = runInacbgDari({ ...h, cbg: { ...h.cbg, code: h.cbg.code ?? "" } });
    expect(run).toMatchObject({ sistem: "inacbg", stage: 2, tarif: 7_620_000, pilihan: ["SD01"], valid: true, logicVersion: "5.10" });
    expect(inacbgValid("X-0-99-X")).toBe(false);
  });

  it("bentuk lama + 4 slot special CMG berkode kosong bukan pilihan; sub-akut & kronis ikut tarif", () => {
    const slot = (type: string) => ({ code: "", description: "", tariff: 0, type });
    const h = HasilInacbgWs.parse({
      cbg: { code: "I-4-10-II", description: "Gagal jantung", tariff: "5000000" },
      sub_acute: { code: "SF-1-10-I", description: "ADL Score: 14", tariff: 750_000 },
      chronic: { code: "", description: "ADL Score: 0", tariff: 0 },
      special_cmg: ["Special Procedure", "Special Prosthesis", "Special Investigation", "Special Drug"].map(slot),
      kelas: "kelas_3",
      status_cd: "normal",
    });
    const run = runInacbgDari({ ...h, cbg: { ...h.cbg, code: h.cbg.code ?? "" } });
    expect(run).toMatchObject({ stage: 1, pilihan: [], opsi: [], tarif: 5_750_000, valid: true });
  });
});

describe("opsiDariWs", () => {
  it("membuang opsi tanpa kode dan memangkas spasi", () => {
    expect(opsiDariWs([{ code: " A1 ", description: " Satu ", tariff: 10.6 }, { code: null }])).toEqual([{ kode: "A1", deskripsi: "Satu", tarif: 11 }]);
  });
});
