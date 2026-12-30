// route() — wrapper Route handler yang SERAGAM (FLOWS §2/§3). Setiap endpoint:
//   Origin(assertAllowedOrigin) → AuthN(getActor) → RBAC(assertCan) → Zod(params/query/body) →
//   handler(1 service) → envelope sukses → handleError pada exception.
// Route jadi TIPIS: tak ada try/catch, parsing, atau if-else domain tersebar.
//
// Pemakaian:
//   export const POST = route({
//     resource: "registration.pasien", action: "create",
//     body: RegisterPatientInput, status: 201,
//     handler: ({ body, actor }) => patientService.registerPatient(body, actor),
//   });

import { NextResponse, after } from "next/server";
import type { ZodType } from "zod";
import { getActor, assertCan, type Actor } from "@/lib/auth/actor";
import { handleError } from "@/lib/errors/handleError";
import { success, type Meta } from "@/lib/http/envelope";
import { Errors } from "@/lib/errors/appError";
import { loadKunjunganInScope } from "@/lib/services/clinicalScope";
import { assertAllowedOrigin } from "@/lib/http/originGuard";
import type { KunjunganDiakses } from "@/lib/services/audit/luarArea";
import { alasanTolakTulis } from "@/lib/kunjungan/tulisRekamMedis";
import {
  aksesRekamMedisService,
  clientIp,
  domainFromPath,
  type AksesDaftar,
  type AksesSubject,
} from "@/lib/services/audit/aksesRekamMedisService";

// Hasil ber-anotasi (status/message/meta) tanpa membuat `data` ambigu. Handler boleh
// kembalikan data mentah (→ status default, tanpa message) ATAU reply(...) untuk kontrol.
const REPLY = Symbol("ehis.reply");
interface Reply<T> {
  [REPLY]: true;
  data: T;
  status?: number;
  message?: string;
  meta?: Meta;
}

/** Bungkus hasil dengan status/message/meta eksplisit (mis. 201 + "Pasien dibuat"). */
export function reply<T>(data: T, opts: { status?: number; message?: string; meta?: Meta } = {}): Reply<T> {
  return { [REPLY]: true, data, ...opts };
}

/** Shortcut list: data + meta cursor (→ envelope.meta). */
export function paginated<T>(data: T, meta: Meta): Reply<T> {
  return reply(data, { meta });
}

// Jawaban berkas biner (mis. PDF klaim E-Klaim) — BUKAN envelope JSON. Galat tetap lewat envelope JSON
// (handleError), jadi klien membaca berkas hanya bila status 2xx. `data` = subjek untuk `aksesLog`.
const BERKAS = Symbol("ehis.berkas");
interface Berkas<T> {
  [BERKAS]: true;
  isi: Uint8Array;
  contentType: string;
  namaFile: string;
  data: T;
}

/** Bungkus berkas biner: diunduh (`attachment`), tidak pernah disimpan cache (`no-store`). */
export function berkas<T>(isi: Uint8Array, opts: { contentType: string; namaFile: string }, data: T): Berkas<T> {
  return { [BERKAS]: true, isi, ...opts, data };
}

/** Data di balik reply(...)/berkas(...) — yang diterima opsi `aksesLog`. */
type Unreply<R> = R extends Reply<infer T> ? T : R extends Berkas<infer T> ? T : R;

function isReply(v: unknown): v is Reply<unknown> {
  return typeof v === "object" && v !== null && (v as Record<symbol, unknown>)[REPLY] === true;
}

function isBerkas(v: unknown): v is Berkas<unknown> {
  return typeof v === "object" && v !== null && (v as Record<symbol, unknown>)[BERKAS] === true;
}

/** Nama berkas aman untuk header (ASCII; karakter lain → "_"). */
const namaAman = (n: string) => n.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "berkas";

function jawabBerkas(b: Berkas<unknown>): Response {
  return new Response(new Uint8Array(b.isi), {
    status: 200,
    headers: {
      "Content-Type": b.contentType,
      "Content-Length": String(b.isi.byteLength),
      "Content-Disposition": `attachment; filename="${namaAman(b.namaFile)}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

interface HandlerArgs<B, Q, P> {
  req: Request;
  body: B;
  query: Q;
  params: P;
  actor: Actor;
  idempotencyKey?: string;
}

interface RouteConfig<B, Q, P, R> {
  /** RBAC (FLOWS §6) — bila di-set, assertCan dijalankan sebelum handler. */
  resource?: string;
  action?: string;
  body?: ZodType<B>;
  query?: ZodType<Q>;
  params?: ZodType<P>;
  /** HTTP status sukses (default 200; POST create → 201). */
  status?: number;
  /** ABAC unit-scope (FLOWS §6): bila true, `params.id` diperlakukan sebagai kunjunganId
   *  → ditolak (404) bila di luar unit kerja actor. Default ON untuk resource `clinical.*`
   *  (semua endpoint rekam medis = /kunjungan/[id]/…). Set `false` utk mematikan. */
  scopeKunjungan?: boolean;
  allowWhenLocked?: boolean;
  sebelumDiterima?: boolean;
  /** Log akses BACA rekam medis (PRD E5 · FR-5.1). GET ber-scopeKunjungan dicatat OTOMATIS.
   *  Rute GET lain yang menampilkan data pasien (detail pasien, order Lab/Rad/Farmasi) memasang
   *  ini: kembalikan subjek dari hasil handler (kunjunganId cukup — pasien/unit diturunkan).
   *  Tulis SESUDAH `handler` di objek konfigurasi: TypeScript menyimpulkan tipe hasil `R` dari kiri
   *  ke kanan, jadi bila `aksesLog` di depan, parameter `data` bertipe `unknown` (galat tsc di CI). */
  aksesLog?: (data: Unreply<R>, params: P) => (AksesSubject & { domain?: string }) | null;
  aksesDaftar?: (data: Unreply<R>) => AksesDaftar;
  handler: (args: HandlerArgs<B, Q, P>) => Promise<R> | R;
}

const AKSI_TULIS = new Set(["create", "update", "delete"]);

type Ctx = { params?: Promise<Record<string, string>> };

async function readJson(req: Request): Promise<unknown> {
  const text = await req.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    throw Errors.validation("Body bukan JSON yang valid");
  }
}

export function route<B = undefined, Q = undefined, P = undefined, R = unknown>(
  config: RouteConfig<B, Q, P, R>,
) {
  return async (req: Request, ctx?: Ctx): Promise<Response> => {
    try {
      // SG-02: tolak request lintas situs SEBELUM AuthN (tak bocorkan status sesi).
      assertAllowedOrigin(req);
      const actor = await getActor(req);
      if (config.resource && config.action) assertCan(actor, config.resource, config.action);

      const rawParams = ctx?.params ? await ctx.params : {};
      const params = (config.params ? config.params.parse(rawParams) : rawParams) as P;

      // ABAC unit-scope (anti-IDOR): clinical.* → params.id = kunjunganId harus di unit kerja actor.
      const scopeKunjungan = config.scopeKunjungan ?? !!config.resource?.startsWith("clinical.");
      const ip = clientIp(req);
      const domain = domainFromPath(new URL(req.url).pathname);
      const menulis = !!config.resource?.startsWith("clinical.") && AKSI_TULIS.has(config.action ?? "");
      let scoped: KunjunganDiakses | null = null;
      if (scopeKunjungan) {
        const id = (params as { id?: unknown } | undefined)?.id;
        if (typeof id === "string") {
          const k = await loadKunjunganInScope(id, actor, undefined, {
            // Percobaan membuka kunjungan di luar unit kerja → dicatat "denied" (method apa pun).
            onDenied: (d) =>
              after(() =>
                aksesRekamMedisService.recordRead({
                  actor, kunjunganId: d.id, patientId: d.patientId, unit: d.unit, domain, outcome: "denied", ip,
                }),
              ),
          });
          scoped = k;
          if (menulis) {
            const ditolak = alasanTolakTulis(k, {
              saatTerkunci: config.allowWhenLocked,
              sebelumDiterima: config.sebelumDiterima,
            });
            if (ditolak) throw Errors.forbiddenState(ditolak);
          }
        }
      }

      const rawQuery = Object.fromEntries(new URL(req.url).searchParams);
      const query = (config.query ? config.query.parse(rawQuery) : undefined) as Q;

      const body = (config.body ? config.body.parse(await readJson(req)) : undefined) as B;

      const idempotencyKey = req.headers.get("Idempotency-Key") ?? undefined;

      const result = await config.handler({ req, body, query, params, actor, idempotencyKey });

      // Log akses BACA rekam medis — sesudah respons terkirim (tak memperlambat/menggagalkan GET).
      const kunjungan = scoped;
      const membaca = req.method === "GET";
      if (kunjungan && (membaca || menulis)) {
        after(() => aksesRekamMedisService.recordKunjungan({ actor, kunjungan, tulis: !membaca, domain, ip }));
      }
      if (membaca) {
        const data = (isReply(result) || isBerkas(result) ? result.data : result) as Unreply<R>;
        const subj = kunjungan ? null : config.aksesLog?.(data, params);
        if (subj) {
          const d = subj.domain ?? domain;
          after(() => aksesRekamMedisService.recordRead({ actor, ...subj, domain: d, outcome: "allowed", ip }));
        }
        const daftar = config.aksesDaftar?.(data);
        if (daftar) after(() => aksesRekamMedisService.recordDaftar({ actor, ...daftar, ip }));
      }

      if (result instanceof Response) return result;
      if (isBerkas(result)) return jawabBerkas(result);
      const fallback = config.status ?? 200;
      if (isReply(result)) {
        return NextResponse.json(success(result.data, result.message, result.meta), {
          status: result.status ?? fallback,
        });
      }
      return NextResponse.json(success(result), { status: fallback });
    } catch (e) {
      const { status, body } = handleError(e);
      return NextResponse.json(body, { status });
    }
  };
}
