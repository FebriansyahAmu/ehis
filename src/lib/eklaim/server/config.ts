import "server-only";

/**
 * Konfigurasi konektor E-Klaim dari env (SERVER-ONLY) — C-T7 · EKL-R1/R7.
 *
 * Env hanya BOOTSTRAP: URL, kunci, dan kode tarif yang disimpan di `eklaim.konfigurasi` (UI admin,
 * tulis-saja) menimpa nilai env — penggabungan dilakukan Service (`services/eklaim/koneksiService.ts`),
 * bukan di sini (konektor tidak menyentuh DB). Mode SELALU dari env: batas atas per deployment
 * (instance dev tidak bisa diubah jadi prod dari UI).
 *
 *   EKLAIM_MODE           mock | dev | prod   (default mock — tanpa jaringan, bentuk respons sama;
 *                         dev = instance E-Klaim uji, mis. http://localhost/E-Klaim/ws.php)
 *   EKLAIM_BASE_URL       http://<server-eklaim>/E-Klaim/ws.php
 *   EKLAIM_KEY            64 karakter hex (Setup → Integrasi → SIMRS di aplikasi E-Klaim)
 *   EKLAIM_TIMEOUT_MS     default 15000 (grouping bisa beberapa detik)
 *   EKLAIM_KODE_TARIF     kode tarif RS bawaan (AP…RSAB) — EG-19
 *   EKLAIM_BULAN_WAJIB_RME bulan layanan pertama wajib RME/SEB (default 2027-06)
 *   EKLAIM_DEBUG          true = `?mode=debug` (payload TANPA enkripsi). Hanya mode dev; prod ditolak.
 */

import { createHash } from "node:crypto";
import { z } from "zod";
import { EklaimConfigError } from "./errors";

export type EklaimMode = "mock" | "dev" | "prod";

const kosongJadiUndef = <T extends z.ZodTypeAny>(s: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), s);

const EnvSchema = z.object({
  EKLAIM_MODE: kosongJadiUndef(z.enum(["mock", "dev", "prod"]).default("mock")),
  EKLAIM_BASE_URL: kosongJadiUndef(z.string().url().optional()),
  EKLAIM_KEY: kosongJadiUndef(z.string().trim().regex(/^[0-9a-fA-F]{64}$/, "harus 64 karakter hex").optional()),
  EKLAIM_TIMEOUT_MS: kosongJadiUndef(z.coerce.number().int().positive().max(120_000).default(15_000)),
  EKLAIM_KODE_TARIF: kosongJadiUndef(z.string().trim().max(10).optional()),
  EKLAIM_BULAN_WAJIB_RME: kosongJadiUndef(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).default("2027-06")),
  EKLAIM_DEBUG: kosongJadiUndef(z.enum(["true", "false"]).default("false")),
});

export interface EklaimEnv {
  mode: EklaimMode;
  baseUrl: string | null;
  kunciHex: string | null;
  timeoutMs: number;
  kodeTarif: string | null;
  bulanWajibRme: string;
  debug: boolean;
}

let cached: EklaimEnv | null = null;

/** Env tervalidasi (di-cache). Env rusak → `EklaimConfigError` (fail-fast, bukan diam-diam mock). */
export function getEklaimEnv(): EklaimEnv {
  if (cached) return cached;
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const isu = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new EklaimConfigError(`Env E-Klaim tidak valid: ${isu}`);
  }
  const e = parsed.data;
  if (e.EKLAIM_DEBUG === "true" && e.EKLAIM_MODE === "prod") {
    throw new EklaimConfigError("EKLAIM_DEBUG dilarang di mode prod — payload terkirim tanpa enkripsi (EKL-R7)");
  }
  cached = {
    mode: e.EKLAIM_MODE,
    baseUrl: e.EKLAIM_BASE_URL ?? null,
    kunciHex: e.EKLAIM_KEY?.toLowerCase() ?? null,
    timeoutMs: e.EKLAIM_TIMEOUT_MS,
    kodeTarif: e.EKLAIM_KODE_TARIF ?? null,
    bulanWajibRme: e.EKLAIM_BULAN_WAJIB_RME,
    debug: e.EKLAIM_DEBUG === "true" && e.EKLAIM_MODE === "dev",
  };
  return cached;
}

/** Reset cache (test). */
export function resetEklaimEnvCache(): void {
  cached = null;
}

/**
 * Kunci tetap untuk mode mock bila belum ada kunci — DIBUAT DETERMINISTIK agar ws.php tiruan dan
 * konektor memakai kunci yang sama. Tidak pernah dipakai di mode dev/prod.
 */
export const KUNCI_MOCK_HEX = createHash("sha256").update("ehis-eklaim-mock-ws").digest("hex");

/** Konfigurasi efektif satu panggilan (hasil gabung env + DB oleh Service). */
export interface EklaimKoneksiConfig {
  mode: EklaimMode;
  /** URL ws.php. Mode mock boleh null. */
  baseUrl: string | null;
  /** Kunci 64 hex. Mode mock tanpa kunci → `KUNCI_MOCK_HEX`. */
  kunciHex: string;
  timeoutMs: number;
  debug: boolean;
}

/** Baris konfigurasi DB (C-S08) yang SUDAH didekripsi. `kunciHex` null = kosong atau tak bisa didekripsi. */
export interface KonfigurasiTersimpan {
  baseUrl: string | null;
  kunciHex: string | null;
  kodeTarif: string | null;
  bulanWajibRme: string | null;
}

export interface KoneksiEfektif extends EklaimKoneksiConfig {
  kodeTarif: string | null;
  bulanWajibRme: string;
  /** URL & kunci tersedia (mode mock selalu true — memakai kunci tiruan bila kosong). */
  dikonfigurasi: boolean;
}

/**
 * Gabung env + konfigurasi DB → koneksi efektif. DB menimpa env untuk URL/kunci/kode tarif; mode SELALU
 * dari env (EKL-R7). Satu-satunya aturan gabung — dipakai Service aplikasi dan skrip uji kontrak.
 */
export function gabungKoneksi(env: EklaimEnv, db: KonfigurasiTersimpan | null): KoneksiEfektif {
  const kunciHex = db?.kunciHex ?? env.kunciHex ?? (env.mode === "mock" ? KUNCI_MOCK_HEX : "");
  const baseUrl = db?.baseUrl ?? env.baseUrl;
  return {
    mode: env.mode,
    baseUrl,
    kunciHex,
    timeoutMs: env.timeoutMs,
    debug: env.debug,
    kodeTarif: db?.kodeTarif ?? env.kodeTarif,
    bulanWajibRme: db?.bulanWajibRme ?? env.bulanWajibRme,
    dikonfigurasi: env.mode === "mock" || (Boolean(baseUrl) && /^[0-9a-f]{64}$/i.test(kunciHex)),
  };
}
