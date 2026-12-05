/**
 * Hasil grouper E-Klaim (`response_idrg` / `response_inacbg`) → baris `eklaim.grouping_run` (C-S04). Murni,
 * tanpa DB — dipakai grouping langsung (C-A07) dan tarik dari E-Klaim (C-A16) agar satu hasil yang sama
 * selalu tercatat dengan angka yang sama.
 */

import type { HasilIdrgWs, HasilInacbgWs } from "@/lib/eklaim/server/kontrak";
import type { OpsiGroupingDTO } from "@/lib/schemas/eklaim/klaim";

export interface RunGroupingBaru {
  sistem: "idrg" | "inacbg";
  stage: 1 | 2;
  pilihan: string[];
  kodeHasil: string;
  deskripsi: string;
  mdc: string | null;
  costWeight: number | null;
  tarif: number;
  valid: boolean;
  opsi: OpsiGroupingDTO[];
  statusCd: string | null;
  logicVersion: string | null;
  scriptVersion: string | null;
}

type OpsiWs = { code?: string | null; description?: string | null; tariff?: number | null };

/** iDRG berawalan `36` = tidak bisa di-grouping; final ditolak E-Klaim (C-E2). */
export const idrgValid = (kode: string) => !kode.startsWith("36");
/** INA-CBG berawalan `X` = tidak bisa di-grouping. */
export const inacbgValid = (kode: string) => !kode.toUpperCase().startsWith("X");

export function opsiDariWs(daftar: readonly OpsiWs[]): OpsiGroupingDTO[] {
  return daftar
    .map((o) => ({ kode: (o.code ?? "").trim(), deskripsi: (o.description ?? "").trim(), tarif: Math.round(o.tariff ?? 0) }))
    .filter((o) => o.kode !== "");
}

const kodeDari = (daftar: readonly OpsiWs[]) => daftar.map((o) => (o.code ?? "").trim()).filter(Boolean);

/**
 * `response_idrg` → run. Stage 2 tidak lagi memuat `topup_options`, jadi opsi diambil dari stage 1
 * (`opsiStage1`) agar riwayat tetap menunjukkan pilihan apa saja yang tersedia.
 */
export function runIdrgDari(h: HasilIdrgWs & { drg_code: string }, opts: { stage?: 1 | 2; opsiStage1?: OpsiGroupingDTO[] } = {}): RunGroupingBaru {
  const pilihan = kodeDari(h.topup);
  const opsiRespons = opsiDariWs(h.topup_options);
  return {
    sistem: "idrg",
    stage: opts.stage ?? (pilihan.length > 0 ? 2 : 1),
    pilihan,
    kodeHasil: h.drg_code,
    deskripsi: h.drg_description ?? "",
    mdc: h.mdc_number ?? null,
    costWeight: h.total_cost_weight ?? h.cost_weight ?? null,
    tarif: Math.round(h.total_tarif ?? 0),
    valid: idrgValid(h.drg_code),
    opsi: opsiRespons.length > 0 ? opsiRespons : (opts.opsiStage1 ?? []),
    statusCd: h.status_cd ?? null,
    logicVersion: h.logic_version ?? null,
    scriptVersion: h.script_version ?? null,
  };
}

/** `response_inacbg` → run. Tarif = tarif CBG + sub-akut + kronis + special CMG yang dipilih. */
export function runInacbgDari(h: HasilInacbgWs & { cbg: { code: string } }, opts: { stage?: 1 | 2; opsiStage1?: OpsiGroupingDTO[] } = {}): RunGroupingBaru {
  const pilihan = kodeDari(h.special_cmg);
  const tambahan = [h.sub_acute, h.chronic, ...h.special_cmg].reduce((s, o) => s + (o?.tariff ?? 0), 0);
  const opsiRespons = opsiDariWs(h.special_cmg_option);
  return {
    sistem: "inacbg",
    stage: opts.stage ?? (pilihan.length > 0 ? 2 : 1),
    pilihan,
    kodeHasil: h.cbg.code,
    deskripsi: h.cbg.description ?? "",
    mdc: null,
    costWeight: null,
    tarif: Math.round((h.cbg.tariff ?? 0) + tambahan),
    valid: inacbgValid(h.cbg.code),
    opsi: opsiRespons.length > 0 ? opsiRespons : (opts.opsiStage1 ?? []),
    statusCd: h.status_cd ?? null,
    logicVersion: h.inacbg_version ?? null,
    scriptVersion: null,
  };
}
