import "server-only";

/**
 * Referensi kode E-Klaim (C-A19) — pencarian ICD-10-IM / ICD-9-CM-IM (iDRG, C-M28/29) dan ICD-10 2010 /
 * ICD-9-CM 2010 (INA-CBG, C-M30/31) LEWAT konektor, dengan cache 24 jam.
 *
 * • Cache IN-PROCESS (pola `auth/rbacCache`): kata cari ternormalisasi → hasil; panggilan serentak untuk
 *   kata yang sama digabung (inflight). Hanya hasil SUKSES yang dicache — galat tidak "menempel" 24 jam.
 *   Saat Redis aktif: ganti substrat di sini saja, pemanggil tidak berubah.
 * • Indeks per kode ikut diisi dari setiap hasil pencarian → `resolveKode` (validasi simpan koding C-A06)
 *   umumnya tidak perlu memanggil E-Klaim lagi untuk kode yang baru saja dipilih koder.
 * • Bentuk baris respons belum dipastikan dari contoh resmi (kontrak `BarisKodeWs` toleran): tuple
 *   `[nama, kode]` (INA-CBG) atau objek `{code, description, validcode, im}` (iDRG). `validcode="0"`
 *   (kode kategori yang tidak boleh dikoding) dibuang; `im="1"` = kode IM yang tidak dikenal INA-CBG
 *   **[verifikasi]** pada instance uji.
 * • Galat E-Klaim → AppError (detail `eklaim`); dicatat di audit (klaimId null — panggilan non-klaim).
 */

import type { Actor } from "@/lib/auth/actor";
import { Errors } from "@/lib/errors/appError";
import { METHOD } from "@/lib/eklaim/server/methods";
import type { BarisKodeWs } from "@/lib/eklaim/server/kontrak";
import type { ReferensiKodeDTO, ReferensiQuery } from "@/lib/schemas/eklaim/klaim";
import { resolveActorNama } from "@/lib/services/actorName";
import { galatKeAppError, panggilTeraudit } from "./koneksiService";

type Sistem = ReferensiKodeDTO["sistem"];
type Jenis = ReferensiKodeDTO["jenis"];

const TTL_MS = 24 * 60 * 60 * 1000;
const MAKS_KATA = 1_500;
const MAKS_KODE = 20_000;
const BATAS_HASIL = 30;

const METHOD_CARI = {
  idrg: { dx: METHOD.searchDiagnosisInagrouper, px: METHOD.searchProceduresInagrouper },
  inacbg: { dx: METHOD.searchDiagnosis, px: METHOD.searchProcedures },
} as const;

interface Entri<T> {
  nilai: T;
  at: number;
}

interface CacheReferensi {
  kata: Map<string, Entri<ReferensiKodeDTO[]>>;
  kode: Map<string, Entri<ReferensiKodeDTO>>;
  inflight: Map<string, Promise<ReferensiKodeDTO[]>>;
}

// globalThis: tahan HMR dev (pola state tiruan) — satu cache per proses.
const g = globalThis as unknown as { __ehisEklaimReferensi?: CacheReferensi };
const cache: CacheReferensi = (g.__ehisEklaimReferensi ??= { kata: new Map(), kode: new Map(), inflight: new Map() });

const normalKata = (q: string) => q.trim().replace(/\s+/g, " ").toLowerCase();
export const normalKode = (kode: string) => kode.trim().toUpperCase().replace(/\.$/, "");
const kunciKata = (s: Sistem, j: Jenis, q: string) => `${s}|${j}|${normalKata(q)}`;
const kunciKode = (s: Sistem, j: Jenis, kode: string) => `${s}|${j}|${normalKode(kode)}`;

function ambil<T>(peta: Map<string, Entri<T>>, kunci: string): T | undefined {
  const e = peta.get(kunci);
  if (!e) return undefined;
  if (Date.now() - e.at > TTL_MS) {
    peta.delete(kunci);
    return undefined;
  }
  return e.nilai;
}

/** Simpan + batasi ukuran (buang entri tertua — urutan sisip Map). */
function simpan<T>(peta: Map<string, Entri<T>>, kunci: string, nilai: T, maks: number) {
  peta.delete(kunci);
  peta.set(kunci, { nilai, at: Date.now() });
  while (peta.size > maks) {
    const tertua = peta.keys().next().value;
    if (tertua === undefined) break;
    peta.delete(tertua);
  }
}

const teks = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());

/** Satu baris respons pencarian → DTO (null = dibuang). */
function barisKeDto(b: BarisKodeWs, sistem: Sistem, jenis: Jenis): ReferensiKodeDTO | null {
  if (Array.isArray(b)) {
    const kode = normalKode(teks(b[1]));
    return kode ? { sistem, jenis, kode, deskripsi: teks(b[0]) || kode, berlakuInacbg: true } : null;
  }
  const o = b as Record<string, unknown>;
  const kode = normalKode(teks(o.code));
  if (!kode || teks(o.validcode) === "0") return null;
  return {
    sistem,
    jenis,
    kode,
    deskripsi: teks(o.description) || kode,
    // INA-CBG selalu berlaku di sistemnya sendiri; iDRG: `im="1"` = kode IM tanpa padanan INA-CBG.
    berlakuInacbg: sistem === "inacbg" ? true : teks(o.im) !== "1",
  };
}

async function cariKeEklaim(q: ReferensiQuery, actor: Actor): Promise<ReferensiKodeDTO[]> {
  const method = METHOD_CARI[q.sistem][q.jenis];
  const actorNama = await resolveActorNama(actor);
  const hasil = await panggilTeraudit({ actor, actorNama }, method, { keyword: q.q.trim() });
  if (!hasil.ok) throw galatKeAppError(hasil.error, method);

  const data = hasil.respons.response?.data;
  const baris = Array.isArray(data) ? data : []; // "EMPTY" / absen = tidak ada hasil
  const lihat = new Set<string>();
  const rows: ReferensiKodeDTO[] = [];
  for (const b of baris) {
    const dto = barisKeDto(b, q.sistem, q.jenis);
    if (!dto || lihat.has(dto.kode)) continue;
    lihat.add(dto.kode);
    rows.push(dto);
  }
  for (const r of rows) simpan(cache.kode, kunciKode(r.sistem, r.jenis, r.kode), r, MAKS_KODE);
  return rows;
}

/** Urutan tampil: kode persis → awalan kode → kata di deskripsi → sisanya (stabil per kode). */
function urutkan(rows: ReferensiKodeDTO[], q: string): ReferensiKodeDTO[] {
  const t = normalKata(q);
  const tk = t.toUpperCase();
  const skor = (r: ReferensiKodeDTO) =>
    r.kode === tk ? 0 : r.kode.startsWith(tk) ? 1 : r.deskripsi.toLowerCase().split(/\s+/).some((w) => w.startsWith(t)) ? 2 : 3;
  return [...rows].sort((a, b) => skor(a) - skor(b) || a.kode.localeCompare(b.kode));
}

/** C-A19 — cari kode di referensi E-Klaim (cache 24 jam). */
export async function cariKode(q: ReferensiQuery, actor: Actor): Promise<ReferensiKodeDTO[]> {
  const kata = normalKata(q.q);
  if (kata.length < 2) throw Errors.validation("Ketik minimal 2 karakter");
  const kunci = kunciKata(q.sistem, q.jenis, kata);

  let rows = ambil(cache.kata, kunci);
  if (!rows) {
    let janji = cache.inflight.get(kunci);
    if (!janji) {
      // Kata dikirim apa adanya (spasi dirapikan); kunci cache tidak peka huruf besar/kecil.
      janji = cariKeEklaim({ ...q, q: q.q.trim().replace(/\s+/g, " ") }, actor).finally(() => cache.inflight.delete(kunci));
      cache.inflight.set(kunci, janji);
    }
    rows = await janji;
    simpan(cache.kata, kunci, rows, MAKS_KATA);
  }
  return urutkan(rows, kata).slice(0, BATAS_HASIL);
}

/**
 * Cari satu kode PERSIS di referensi (validasi simpan koding + snapshot deskripsi). Indeks dulu; bila
 * belum ada, cari ke E-Klaim memakai kode itu sendiri sebagai kata. null = kode tidak dikenal sistem itu.
 */
export async function resolveKode(sistem: Sistem, jenis: Jenis, kode: string, actor: Actor): Promise<ReferensiKodeDTO | null> {
  const k = normalKode(kode);
  const ada = ambil(cache.kode, kunciKode(sistem, jenis, k));
  if (ada) return ada;
  const rows = await cariKode({ sistem, jenis, q: k }, actor);
  return rows.find((r) => r.kode === k) ?? ambil(cache.kode, kunciKode(sistem, jenis, k)) ?? null;
}

/** Kosongkan cache (uji / sesudah konfigurasi koneksi berubah). */
export function bersihkanCacheReferensi(): void {
  cache.kata.clear();
  cache.kode.clear();
  cache.inflight.clear();
}
