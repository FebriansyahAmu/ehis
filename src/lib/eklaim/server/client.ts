import "server-only";

/**
 * Klien Web Service E-Klaim — SATU choke-point transport untuk 34 method (EKL-R3/R6):
 *
 *   validasi `data` (kontrak Zod) → amplop {metadata, data} → enkripsi (C-T2) → POST ws.php
 *   → ambil blok BEGIN/END → verifikasi signature waktu konstan + dekripsi (C-T3) → amplop respons
 *   → `metadata.code ≠ 200` = galat bisnis (Result) → validasi respons per method (Zod).
 *
 * Mode `mock` memakai ws.php TIRUAN in-process ([mock/wsTiruan.ts]) yang menerima body TERENKRIPSI
 * yang sama — seluruh pipeline kriptografi & parsing ikut teruji; hanya hop jaringan yang diganti.
 * Pindah ke `dev`/`prod` = isi URL + kunci, tanpa mengubah Service.
 *
 * Retry ≤2× HANYA untuk transport (timeout/koneksi/HTTP 5xx/database E-Klaim mati) dan E2029 (EKL-R10). Galat bisnis lain
 * dikembalikan apa adanya. Konektor TIDAK menyentuh DB dan tidak tahu aktor (audit di Service).
 * Payload TIDAK pernah di-log (EKL-R9 — berisi NIK, nomor kartu, diagnosa).
 */

import { AmplopRespons, KONTRAK, type DataMethod, type MethodKontrak, type ResponsMethod } from "./kontrak";
import { META_KUNCI } from "./methods";
import { ambilBlok, dekripsi, enkripsi, EklaimCryptoError, kunciDariHex } from "./crypto";
import { bolehRetry, galatBisnis, type EklaimError } from "./errors";
import { catatGagalTransport, catatSukses, sirkuitMengizinkan } from "./circuit";
import type { EklaimKoneksiConfig } from "./config";
import { wsTiruan } from "./mock/wsTiruan";

const MAKS_RETRY = 2;

export type HasilPanggil<T> =
  | { ok: true; respons: T; kode: string; percobaan: number; durasiMs: number }
  | { ok: false; error: EklaimError; percobaan: number; durasiMs: number };

const jeda = (n: number) => new Promise((r) => setTimeout(r, Math.min(3_000, 400 * 2 ** (n - 1))));

const isAbort = (e: unknown) =>
  (e instanceof DOMException && e.name === "AbortError") || (e as { name?: string } | null)?.name === "AbortError";

/** Kirim body ke ws.php (nyata atau tiruan). Kembalikan teks respons mentah atau galat transport. */
async function kirimBody(cfg: EklaimKoneksiConfig, body: string): Promise<{ ok: true; teks: string } | { ok: false; error: EklaimError }> {
  if (cfg.mode === "mock") return { ok: true, teks: await wsTiruan(body, cfg.kunciHex) };
  if (!cfg.baseUrl) return { ok: false, error: { jenis: "konfigurasi", kode: "URL", kelas: "konfigurasi", pesan: "URL ws.php E-Klaim belum dikonfigurasi" } };

  const url = cfg.debug ? `${cfg.baseUrl}${cfg.baseUrl.includes("?") ? "&" : "?"}mode=debug` : cfg.baseUrl;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), cfg.timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: ac.signal,
      cache: "no-store",
    });
    const teks = await res.text();
    if (!res.ok && res.status >= 500) {
      return { ok: false, error: { jenis: "transport", kode: "HTTP", kelas: "transport", pesan: `Server E-Klaim menjawab HTTP ${res.status}` } };
    }
    // E-Klaim gagal membuka database MySQL-nya sendiri: menjawab HTTP 200 berisi teks galat mysqli
    // (teruji dev 2026-12-05: "Connect Error (2054)" saat port 3306 dipegang MySQL lain). Setara 5xx.
    const galatDb = /^\s*Connect Error \((\d+)\)/.exec(teks);
    if (galatDb) {
      return {
        ok: false,
        error: {
          jenis: "transport",
          kode: "SERVER",
          kelas: "transport",
          pesan: `Server E-Klaim gagal tersambung ke database-nya (MySQL galat ${galatDb[1]}) — layanan database di server E-Klaim perlu diperiksa`,
        },
      };
    }
    return { ok: true, teks };
  } catch (e) {
    return {
      ok: false,
      error: isAbort(e)
        ? { jenis: "transport", kode: "TIMEOUT", kelas: "transport", pesan: `Server E-Klaim tidak menjawab dalam ${cfg.timeoutMs} ms` }
        : { jenis: "transport", kode: "JARINGAN", kelas: "transport", pesan: "Server E-Klaim tidak dapat dihubungi" },
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Teks respons → objek JSON (dekripsi bila terbungkus). Galat plaintext dari server tetap dibaca. */
function bacaRespons(cfg: EklaimKoneksiConfig, teks: string, kunci: Buffer): { ok: true; json: unknown } | { ok: false; error: EklaimError } {
  try {
    const blok = ambilBlok(teks);
    if (blok !== null) return { ok: true, json: JSON.parse(dekripsi(blok, kunci)) };
    const t = teks.trim();
    // Mode debug, atau galat yang dikirim server tanpa enkripsi (mis. kunci ditolak).
    if (t.startsWith("{")) return { ok: true, json: JSON.parse(t) };
    if (t.includes("SIGNATURE_NOT_MATCH")) {
      return { ok: false, error: { jenis: "konfigurasi", kode: "SIGNATURE_NOT_MATCH", kelas: "konfigurasi", pesan: "E-Klaim menolak signature EHIS — kunci enkripsi berbeda" } };
    }
    return { ok: false, error: { jenis: "konfigurasi", kode: "FORMAT", kelas: "konfigurasi", pesan: "Respons E-Klaim bukan blok terenkripsi maupun JSON" } };
  } catch (e) {
    if (e instanceof EklaimCryptoError) {
      return {
        ok: false,
        error: {
          jenis: "konfigurasi",
          kode: e.jenis === "SIGNATURE_NOT_MATCH" ? "SIGNATURE_NOT_MATCH" : "FORMAT",
          kelas: "konfigurasi",
          pesan: e.message,
        },
      };
    }
    void cfg;
    return { ok: false, error: { jenis: "konfigurasi", kode: "FORMAT", kelas: "konfigurasi", pesan: "Respons E-Klaim bukan JSON yang sah" } };
  }
}

function ringkasIsu(issues: { path: PropertyKey[]; message: string }[]): string {
  return issues
    .slice(0, 3)
    .map((i) => `${i.path.map(String).join(".") || "(akar)"}: ${i.message}`)
    .join("; ");
}

/**
 * Panggil satu method E-Klaim. `meta` = kunci tambahan di `metadata` (stage/grouper/nomor_sep/nomor_rm).
 * Tidak pernah melempar untuk jalur normal — galat kunci/format/kontrak/bisnis/transport = `ok:false`.
 */
export async function panggilEklaim<M extends MethodKontrak>(
  cfg: EklaimKoneksiConfig,
  method: M,
  data: DataMethod<M>,
  meta: Record<string, string> = {},
): Promise<HasilPanggil<ResponsMethod<M>>> {
  const mulai = Date.now();
  const selesai = (percobaan: number) => ({ percobaan, durasiMs: Date.now() - mulai });

  const req = KONTRAK[method].data.safeParse(data);
  if (!req.success) {
    return { ok: false, error: { jenis: "kontrak", kode: "KONTRAK", kelas: "lain", pesan: `Data ${method} tidak lolos kontrak — ${ringkasIsu(req.error.issues)}` }, ...selesai(0) };
  }
  const metaKurang = (META_KUNCI[method] ?? []).filter((k) => !meta[k]?.trim());
  if (metaKurang.length) {
    return { ok: false, error: { jenis: "kontrak", kode: "KONTRAK", kelas: "lain", pesan: `Metadata ${method} wajib berisi ${metaKurang.join(", ")}` }, ...selesai(0) };
  }

  let kunci: Buffer;
  try {
    kunci = kunciDariHex(cfg.kunciHex);
  } catch {
    return { ok: false, error: { jenis: "konfigurasi", kode: "KUNCI", kelas: "konfigurasi", pesan: "Kunci enkripsi E-Klaim belum diisi atau tidak sah" }, ...selesai(0) };
  }

  const target = cfg.mode === "mock" ? "mock" : (cfg.baseUrl ?? "-");
  if (!sirkuitMengizinkan(target)) {
    return { ok: false, error: { jenis: "transport", kode: "CIRCUIT_OPEN", kelas: "transport", pesan: "Konektor E-Klaim ditahan sementara karena gagal beruntun — coba lagi sebentar" }, ...selesai(0) };
  }

  const plaintext = JSON.stringify({ metadata: { method, ...meta }, data: req.data });

  let percobaan = 0;
  let terakhir: EklaimError = { jenis: "transport", kode: "JARINGAN", kelas: "transport", pesan: "Server E-Klaim tidak dapat dihubungi" };
  while (percobaan <= MAKS_RETRY) {
    percobaan += 1;
    // IV baru tiap percobaan (enkripsi ulang) — jangan kirim ulang blok yang sama.
    const body = cfg.debug && cfg.mode !== "mock" ? plaintext : enkripsi(plaintext, kunci);
    const kirim = await kirimBody(cfg, body);
    if (!kirim.ok) {
      terakhir = kirim.error;
      if (kirim.error.jenis === "transport") catatGagalTransport(target);
      if (bolehRetry(kirim.error) && percobaan <= MAKS_RETRY) {
        await jeda(percobaan);
        continue;
      }
      return { ok: false, error: terakhir, ...selesai(percobaan) };
    }
    catatSukses(target);

    const baca = bacaRespons(cfg, kirim.teks, kunci);
    if (!baca.ok) return { ok: false, error: baca.error, ...selesai(percobaan) };

    const amplop = AmplopRespons.safeParse(baca.json);
    if (!amplop.success) {
      return { ok: false, error: { jenis: "kontrak", kode: "KONTRAK", kelas: "lain", pesan: `Amplop respons ${method} tidak dikenal — ${ringkasIsu(amplop.error.issues)}` }, ...selesai(percobaan) };
    }
    const { code, message, error_no } = amplop.data.metadata;
    if (code !== "200") {
      terakhir = galatBisnis(error_no ?? (code.startsWith("E") ? code : `E${code}`), message, amplop.data.duplicate);
      if (bolehRetry(terakhir) && percobaan <= MAKS_RETRY) {
        await jeda(percobaan);
        continue;
      }
      return { ok: false, error: terakhir, ...selesai(percobaan) };
    }

    const respons = KONTRAK[method].respons.safeParse(baca.json);
    if (!respons.success) {
      return { ok: false, error: { jenis: "kontrak", kode: "KONTRAK", kelas: "lain", pesan: `Respons ${method} tidak sesuai kontrak — ${ringkasIsu(respons.error.issues)}` }, ...selesai(percobaan) };
    }
    return { ok: true, respons: respons.data as ResponsMethod<M>, kode: code, ...selesai(percobaan) };
  }
  return { ok: false, error: terakhir, ...selesai(percobaan) };
}
