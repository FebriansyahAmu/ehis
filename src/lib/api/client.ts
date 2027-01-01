// API client (browser) — satu pintu fetch ke backend EHIS. Envelope-aware:
// sukses → kembalikan data; gagal → lempar ApiError (code+message dari server).
//
// Keamanan (FLOWS §8):
//  • Same-origin relatif ("/api/v1") → tak ada CORS, base URL tak terekspos, cookie HttpOnly
//    ikut otomatis (credentials: "same-origin"). TIDAK pernah kirim kredensial lintas-origin.
//  • Mutation kirim Idempotency-Key (UUID) → cegah dobel-submit saat retry/klik ganda.
//  • Tak ada secret di klien. Pesan error = pesan aman dari server (sudah disanitasi backend).
//  • Mendukung AbortSignal → batalkan in-flight saat unmount (anti memory leak / set-state-after-unmount).

import { bacaPenolakan } from "@/lib/akses/penolakan";
import { uuidBaru } from "@/lib/core/uuid";
import { emitRecordChange } from "@/lib/realtime/perubahanRekam";
import { pulihkanSesi, segarkanDiam } from "@/lib/sesi/segarSesi";

const BASE = "/api/v1";

export interface ApiErrorDetail {
  path?: string;
  message: string;
}

/** Error terstruktur dari envelope `{ ok:false, error }`. */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;
  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
  /** Daftar pesan field (dari Zod) bila ada — untuk binding error form. */
  fieldErrors(): ApiErrorDetail[] {
    return Array.isArray(this.details) ? (this.details as ApiErrorDetail[]) : [];
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  /** Override Idempotency-Key (default: UUID baru per mutation). */
  idempotencyKey?: string;
  tanpaPulihSesi?: boolean;
}

const MUTATIONS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Endpoint auth yang TIDAK boleh memicu auto-refresh (mencegah loop: login/refresh/logout).
// `/auth/me` & endpoint data lain TETAP dapat refresh-retry saat access JWT kedaluwarsa.
const NO_REFRESH = new Set(["/auth/login", "/auth/refresh", "/auth/logout"]);

export function buildUrl(path: string, query?: Query): string {
  if (!query) return BASE + path;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `${BASE}${path}?${qs}` : BASE + path;
}

export interface ApiResult<T> {
  data: T;
  message?: string;
  meta?: unknown;
  status: number;
}

async function sesiBerubah(res: Response): Promise<boolean> {
  const isi = await res.clone().json().catch(() => null);
  return isi?.error?.details?.sesiBerubah === true;
}

async function request<T>(
  method: string,
  path: string,
  opts: RequestOptions = {},
  isRetry = false,
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: string | FormData | undefined;

  if (opts.body instanceof FormData) {
    // Unggah multipart: browser yang menetapkan Content-Type + boundary.
    body = opts.body;
  } else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  if (MUTATIONS.has(method)) {
    headers["Idempotency-Key"] = opts.idempotencyKey ?? uuidBaru();
  }

  const dikirim = Date.now();
  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method,
      headers,
      body,
      signal: opts.signal,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError("NETWORK", "Tidak dapat terhubung ke server", 0);
  }

  // Access JWT kedaluwarsa → coba rotasi refresh sekali, lalu ulangi request asli.
  if (res.status === 401 && !isRetry && !NO_REFRESH.has(path)) {
    const pulih = opts.tanpaPulihSesi
      ? (await sesiBerubah(res)) && (await segarkanDiam(dikirim))
      : await pulihkanSesi(dikirim, opts.signal);
    if (pulih) return request<T>(method, path, opts, true);
  }

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new ApiError("INTERNAL", "Respons server tidak valid", res.status);
  }

  if (json && typeof json === "object" && "ok" in json) {
    const env = json as
      | { ok: true; data: T; message?: string; meta?: unknown }
      | { ok: false; error: { code: string; message: string; details?: unknown } };
    if (env.ok) return { data: env.data, message: env.message, meta: env.meta, status: res.status };
    const ditolak = MUTATIONS.has(method) ? bacaPenolakan(env.error.details) : null;
    if (ditolak) emitRecordChange(ditolak.kunjunganId, "akses");
    throw new ApiError(env.error.code, env.error.message, res.status, env.error.details);
  }
  throw new ApiError("INTERNAL", "Format respons tidak dikenal", res.status);
}

/** Berkas biner hasil GET (mis. PDF klaim). `namaFile` dari Content-Disposition bila ada. */
export interface BerkasUnduhan {
  blob: Blob;
  namaFile: string | null;
}

function namaDariDisposition(h: string | null): string | null {
  const m = h ? /filename="?([^";]+)"?/i.exec(h) : null;
  return m ? m[1] : null;
}

/** GET berkas biner: sukses → Blob; galat tetap envelope JSON → ApiError (sama dengan `request`). */
async function requestBerkas(path: string, opts: Omit<RequestOptions, "body" | "idempotencyKey"> = {}, isRetry = false): Promise<BerkasUnduhan> {
  const dikirim = Date.now();
  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method: "GET",
      headers: { Accept: "*/*" },
      signal: opts.signal,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError("NETWORK", "Tidak dapat terhubung ke server", 0);
  }

  if (res.status === 401 && !isRetry && !NO_REFRESH.has(path)) {
    if (await pulihkanSesi(dikirim, opts.signal)) return requestBerkas(path, opts, true);
  }

  const jenis = res.headers.get("Content-Type") ?? "";
  if (!res.ok || jenis.includes("application/json")) {
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      throw new ApiError("INTERNAL", "Respons server tidak valid", res.status);
    }
    const env = json as { ok?: boolean; error?: { code: string; message: string; details?: unknown } } | null;
    if (env?.ok === false && env.error) throw new ApiError(env.error.code, env.error.message, res.status, env.error.details);
    throw new ApiError("INTERNAL", "Server tidak mengirim berkas", res.status);
  }
  return { blob: await res.blob(), namaFile: namaDariDisposition(res.headers.get("Content-Disposition")) };
}

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, "body">) => request<T>("GET", path, opts),
  /** GET berkas biner (PDF dsb.) — bukan envelope JSON. */
  berkas: (path: string, opts?: Omit<RequestOptions, "body" | "idempotencyKey">) => requestBerkas(path, opts),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "body">) =>
    request<T>("POST", path, { ...opts, body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "body">) =>
    request<T>("PATCH", path, { ...opts, body }),
  /** PUT = ganti utuh (mis. daftar koding E-Klaim yang selalu dikirim lengkap). */
  put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "body">) =>
    request<T>("PUT", path, { ...opts, body }),
  /** `opts.body` opsional — untuk DELETE yang membawa alasan/penjaga versi (mis. hapus klaim E-Klaim). */
  del: <T>(path: string, opts?: RequestOptions) => request<T>("DELETE", path, opts),
};
