import "server-only";

/**
 * Koneksi E-Klaim — resolusi konfigurasi aktif (env + DB), panggilan TERAUDIT, dan pemetaan galat.
 *
 * Mode diambil dari env `EKLAIM_MODE` (batas atas per deployment, tidak bisa diubah dari UI). URL, kunci,
 * kode tarif, dan bulan wajib RME dari tabel konfigurasi (C-A22) dengan fallback env. Kunci disimpan
 * terenkripsi `pii.ts` dan tidak pernah dikirim balik ke browser (EKL-R1).
 *
 * Setiap panggilan E-Klaim menulis 1 baris `eklaim.audit_log` (EKL-R9): method, hash No. SEP & request,
 * kode/galat, durasi, percobaan, aktor — TANPA payload. Gagal tulis audit tidak menggagalkan panggilan.
 */

import { createHash } from "node:crypto";
import type { Actor } from "@/lib/auth/actor";
import { decryptPii, encryptPii, hashPii } from "@/lib/crypto/pii";
import { AppError, Errors, type ErrorCode } from "@/lib/errors/appError";
import { gabungKoneksi, getEklaimEnv, type EklaimMode, type KoneksiEfektif } from "@/lib/eklaim/server/config";
import { panggilEklaim, type HasilPanggil } from "@/lib/eklaim/server/client";
import { labelMethod, METHOD } from "@/lib/eklaim/server/methods";
import type { DataMethod, MethodKontrak, ResponsMethod } from "@/lib/eklaim/server/kontrak";
import type { EklaimError } from "@/lib/eklaim/server/errors";
import { resetSirkuit, statusSirkuit } from "@/lib/eklaim/server/circuit";
import * as konfigurasiDal from "@/lib/dal/eklaim/konfigurasiDal";
import * as auditDal from "@/lib/dal/eklaim/auditDal";
import type { GalatEklaimDTO, KoneksiDTO } from "@/lib/schemas/eklaim/klaim";
import type { KonfigurasiEklaimDTO, SimpanKonfigurasiInput } from "@/lib/schemas/eklaim/klaimInput";
import { resolveActorNama } from "@/lib/services/actorName";

export interface KoneksiAktif extends KoneksiEfektif {
  kunciDiubahAt: Date | null;
}

export async function resolveKoneksi(): Promise<KoneksiAktif> {
  const row = await konfigurasiDal.get();
  let kunciDb: string | null = null;
  if (row?.kunciEnc) {
    try {
      kunciDb = decryptPii(row.kunciEnc);
    } catch {
      kunciDb = null; // kunci DB rusak / kunci PII berganti → dianggap belum dikonfigurasi
    }
  }
  const tersimpan = row ? { baseUrl: row.baseUrl, kunciHex: kunciDb, kodeTarif: row.kodeTarif, bulanWajibRme: row.bulanWajibRme } : null;
  return { ...gabungKoneksi(getEklaimEnv(), tersimpan), kunciDiubahAt: row?.kunciDiubahAt ?? null };
}

// ── Panggilan teraudit ──────────────────────────────────────

interface KonteksDasar {
  actor: Actor;
  actorNama: string;
}

/** Panggilan di luar klaim tersimpan (uji koneksi, referensi kode). */
interface KonteksUmum extends KonteksDasar {
  klaimId?: undefined;
  noSep?: undefined;
  klaimMode?: undefined;
}

/**
 * Panggilan atas satu klaim. `klaimMode` WAJIB: klaim hanya dikenal instance E-Klaim tempat ia dibuat — klaim
 * mode mock tidak ada di E-Klaim dev/prod, dan sebaliknya.
 */
interface KonteksKlaim extends KonteksDasar {
  klaimId: string;
  noSep: string;
  klaimMode: EklaimMode;
}

export type KonteksPanggil = KonteksUmum | KonteksKlaim;

/** Mode tersimpan di `eklaim.klaim.mode` → mode konektor ("uji" = nama lama mode dev). */
export const modeKlaim = (m: string): EklaimMode => (m === "prod" ? "prod" : m === "dev" || m === "uji" ? "dev" : "mock");

const LABEL_MODE: Record<EklaimMode, string> = { mock: "tiruan (mock)", dev: "dev", prod: "produksi" };

function galatModeBeda(klaim: EklaimMode, konektor: EklaimMode): EklaimError {
  const saran =
    klaim === "mock"
      ? "Hapus klaim tiruan ini (hanya di EHIS), lalu buat ulang dari daftar kandidat."
      : "Proses klaim ini dari deployment yang tersambung ke instance tersebut.";
  return {
    jenis: "konfigurasi",
    kode: "MODE",
    kelas: "konfigurasi",
    pesan: `Klaim ini dibuat saat konektor mode ${LABEL_MODE[klaim]}; E-Klaim mode ${LABEL_MODE[konektor]} tidak mengenalnya. ${saran}`,
  };
}

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

/** Panggil E-Klaim lewat konektor + tulis audit. Tidak melempar untuk galat E-Klaim (Result). */
export async function panggilTeraudit<M extends MethodKontrak>(
  ctx: KonteksPanggil,
  method: M,
  data: DataMethod<M>,
  meta: Record<string, string> = {},
  koneksi?: KoneksiAktif,
): Promise<HasilPanggil<ResponsMethod<M>>> {
  const k = koneksi ?? (await resolveKoneksi());
  // Klaim dari instance lain ditolak SEBELUM jaringan (tetap teraudit).
  const modeLain = ctx.klaimMode !== undefined && ctx.klaimMode !== k.mode ? ctx.klaimMode : null;
  const hasil: HasilPanggil<ResponsMethod<M>> = modeLain
    ? { ok: false, error: galatModeBeda(modeLain, k.mode), percobaan: 0, durasiMs: 0 }
    : k.dikonfigurasi
    ? await panggilEklaim(k, method, data, meta)
    : {
        ok: false,
        error: { jenis: "konfigurasi", kode: k.baseUrl ? "KUNCI" : "URL", kelas: "konfigurasi", pesan: "Koneksi E-Klaim belum dikonfigurasi (URL ws.php dan kunci enkripsi)" },
        percobaan: 0,
        durasiMs: 0,
      };

  try {
    await auditDal.insert({
      klaimId: ctx.klaimId ?? null,
      method: labelMethod(method, meta),
      noSepHash: ctx.noSep ? hashPii(ctx.noSep) : null,
      requestHash: sha256(JSON.stringify({ meta, data })),
      sukses: hasil.ok,
      kode: hasil.ok ? hasil.kode : null,
      errorNo: hasil.ok ? null : hasil.error.kode,
      galatKelas: hasil.ok ? null : hasil.error.kelas,
      durasiMs: hasil.durasiMs,
      percobaan: hasil.percobaan,
      actor: ctx.actor.userId,
      actorRole: ctx.actor.roles[0] ?? "-",
      actorNama: ctx.actorNama,
      mode: k.mode,
    });
  } catch (e) {
    console.error("[eklaim] gagal menulis audit panggilan", method, e instanceof Error ? e.message : e);
  }
  return hasil;
}

// ── Galat → AppError ────────────────────────────────────────

export function galatDto(e: EklaimError, method: string): GalatEklaimDTO {
  return { kode: e.kode, pesan: e.pesan, kelas: e.kelas, method, at: new Date().toISOString() };
}

const KODE_HTTP: Record<GalatEklaimDTO["kelas"], ErrorCode> = {
  konfigurasi: "UPSTREAM_ERROR",
  transport: "UPSTREAM_ERROR",
  duplikat: "CONFLICT",
  data: "VALIDATION",
  tahap: "FORBIDDEN_STATE",
  grouping: "VALIDATION",
  program: "VALIDATION",
  koding_inacbg: "VALIDATION",
  lain: "UPSTREAM_ERROR",
};

/** Galat E-Klaim → AppError (detail `eklaim` = GalatEklaimDTO untuk UI, tanpa payload). */
export function galatKeAppError(e: EklaimError, method: string): AppError {
  const dto = galatDto(e, method);
  return new AppError(KODE_HTTP[e.kelas], `E-Klaim ${e.kode}: ${e.pesan}`, { eklaim: dto });
}

// ── Koneksi (C-A21) & konfigurasi (C-A22) ───────────────────

function koneksiDto(k: KoneksiAktif, row: Awaited<ReturnType<typeof konfigurasiDal.get>>): KoneksiDTO {
  const target = k.mode === "mock" ? "mock" : (k.baseUrl ?? "-");
  const terputus = statusSirkuit(target) === "terbuka" || row?.statusKoneksi === "terputus";
  return {
    sumber: "server",
    mode: k.mode,
    status: !k.dikonfigurasi ? "belum_dikonfigurasi" : terputus ? "terputus" : "tersambung",
    versiEklaim: row?.versiEklaim ?? (k.mode === "mock" ? "5.10 (tiruan)" : null),
    diperiksaAt: row?.diperiksaAt?.toISOString() ?? null,
    kunciDiubahAt: k.kunciDiubahAt?.toISOString() ?? null,
    bulanWajibRme: k.bulanWajibRme,
  };
}

export async function getKoneksi(): Promise<KoneksiDTO> {
  const [k, row] = await Promise.all([resolveKoneksi(), konfigurasiDal.get()]);
  return koneksiDto(k, row);
}

/**
 * Uji koneksi: panggil method baca yang ringan (`search_diagnosis` kata "A00") — menguji URL, kunci,
 * signature, dan amplop sekaligus tanpa menyentuh data klaim. Hasil disimpan di konfigurasi.
 */
export async function ujiKoneksi(actor: Actor): Promise<KoneksiDTO> {
  const k = await resolveKoneksi();
  const actorNama = await resolveActorNama(actor);
  resetSirkuit();
  const hasil = await panggilTeraudit({ actor, actorNama }, METHOD.searchDiagnosis, { keyword: "A00" }, {}, k);
  const tersambung = hasil.ok || hasil.error.jenis === "bisnis";
  const row = await konfigurasiDal.upsert({
    statusKoneksi: tersambung ? "tersambung" : "terputus",
    diperiksaAt: new Date(),
    galatKoneksi: hasil.ok ? null : `${hasil.error.kode}: ${hasil.error.pesan}`,
    versiEklaim: tersambung ? (k.mode === "mock" ? "5.10 (tiruan)" : "5.10.x") : null,
  });
  if (!tersambung && !hasil.ok) throw galatKeAppError(hasil.error, METHOD.searchDiagnosis);
  return koneksiDto(k, row);
}

export async function getKonfigurasi(): Promise<KonfigurasiEklaimDTO> {
  const [k, row] = await Promise.all([resolveKoneksi(), konfigurasiDal.get()]);
  return {
    mode: k.mode,
    baseUrl: k.baseUrl,
    kunciTersimpan: Boolean(row?.kunciEnc) || Boolean(getEklaimEnv().kunciHex),
    kunciSumber: row?.kunciEnc ? "konfigurasi" : getEklaimEnv().kunciHex ? "env" : k.mode === "mock" ? "tiruan" : "kosong",
    kunciDiubahAt: k.kunciDiubahAt?.toISOString() ?? null,
    kodeTarif: k.kodeTarif,
    bulanWajibRme: k.bulanWajibRme,
    timeoutMs: k.timeoutMs,
    diubahOleh: row?.diubahOleh ?? null,
    updatedAt: row?.updatedAt?.toISOString() ?? null,
  };
}

/** Simpan konfigurasi. Kunci tulis-saja: kosong/absen = tidak diubah. */
export async function simpanKonfigurasi(input: SimpanKonfigurasiInput, actor: Actor): Promise<KonfigurasiEklaimDTO> {
  const mode: EklaimMode = getEklaimEnv().mode;
  if (mode === "prod" && input.baseUrl && !input.baseUrl.startsWith("https://") && !/^http:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(input.baseUrl)) {
    throw Errors.validation("Mode prod: URL ws.php harus HTTPS atau alamat jaringan lokal RS");
  }
  const nama = await resolveActorNama(actor);
  await konfigurasiDal.upsert({
    ...(input.baseUrl !== undefined ? { baseUrl: input.baseUrl } : {}),
    ...(input.kunci ? { kunciEnc: encryptPii(input.kunci.toLowerCase()), kunciDiubahAt: new Date() } : {}),
    ...(input.kodeTarif !== undefined ? { kodeTarif: input.kodeTarif } : {}),
    ...(input.bulanWajibRme !== undefined ? { bulanWajibRme: input.bulanWajibRme } : {}),
    // Konfigurasi berubah → status koneksi lama tidak berlaku.
    statusKoneksi: null,
    diperiksaAt: null,
    galatKoneksi: null,
    diubahOleh: nama,
  });
  resetSirkuit();
  return getKonfigurasi();
}
