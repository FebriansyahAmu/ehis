// Service BPJS V-Claim — Update SEP (`SEP/2.0/update`, PUT). Layering: Service → connector (R3).
//   • BPJS_MODE=mock (belum ada cons-id) → SELALU SUKSES (pola InsertSPRI/UpdateSPRI) — lihat
//     TECH_DEBT "BPJS mock always-true".
//   • sandbox/prod → PUT ke V-Claim via callBpjs (body `{request:{t_sep}}`, Content-Type
//     x-www-form-urlencoded seperti endpoint SEP lain), audited.
// Audit (R9) + PII hash (R14) via auditedCall. Payload dibangun pemanggil (updateSepService).

import { Ok, type BPJSEnvelope, type BPJSError, type Result } from "@/lib/bpjs/bpjsShared";
import type { UpdateSEPPayload, UpdateTglPulangPayload } from "@/lib/bpjs/bpjsContracts";
import { isBpjsMockMode } from "@/lib/bpjs/server/config";
import { callBpjs } from "@/lib/bpjs/server/httpClient";
import { auditedCall, type AuditContext } from "./audit";
import type { BpjsAuditActor } from "./rencanaKontrol";

const ENDPOINT = "SEP/2.0/update";

/** Bungkus wire BPJS final: `{ request: { t_sep: <payload> } }`. */
export function toSepUpdateWire(payload: UpdateSEPPayload): { request: { t_sep: UpdateSEPPayload } } {
  return { request: { t_sep: payload } };
}

/** V-Claim SEP/2.0/update — perbarui SEP terbit; respons = No. SEP. */
export async function updateSepVclaim(
  payload: UpdateSEPPayload,
  who: BpjsAuditActor & { noKartu?: string },
): Promise<Result<BPJSEnvelope<string>, BPJSError>> {
  const wire = toSepUpdateWire(payload);
  const ctx: AuditContext = {
    service: "vclaim",
    endpoint: ENDPOINT,
    method: "PUT",
    actor: who.actor,
    actorRole: who.actorRole,
    noKartu: who.noKartu,
    requestBody: wire,
  };
  if (isBpjsMockMode()) {
    return auditedCall<string>(ctx, async () =>
      Ok({ metaData: { code: "200", message: "Update SEP berhasil (mock — tanpa cons-id)" }, response: payload.noSep }),
    );
  }
  return auditedCall<string>(ctx, () =>
    callBpjs<string>({
      service: "vclaim",
      method: "PUT",
      path: ENDPOINT,
      body: wire,
      contentType: "application/x-www-form-urlencoded",
    }),
  );
}

// ── Update Tanggal Pulang (SEP/2.0/updtglplg, PUT) ─────────────────────────────
// Dipanggil tglPulangService sesudah kunjungan rawat inap selesai. Wire `{request:{t_sep}}`.
// Mock (tanpa cons-id) SELALU sukses — kontrak tetap ditegakkan pemanggil sebelum ke sini.

const ENDPOINT_TGL_PULANG = "SEP/2.0/updtglplg";

/** Bungkus wire Update Tanggal Pulang: `{ request: { t_sep: <payload> } }`. */
export function toTglPulangWire(payload: UpdateTglPulangPayload): { request: { t_sep: UpdateTglPulangPayload } } {
  return { request: { t_sep: payload } };
}

/** V-Claim SEP/2.0/updtglplg — kirim tanggal & status pulang SEP rawat inap. */
export async function updateTglPulangVclaim(
  payload: UpdateTglPulangPayload,
  who: BpjsAuditActor & { noKartu?: string },
): Promise<Result<BPJSEnvelope<string>, BPJSError>> {
  const wire = toTglPulangWire(payload);
  const ctx: AuditContext = {
    service: "vclaim",
    endpoint: ENDPOINT_TGL_PULANG,
    method: "PUT",
    actor: who.actor,
    actorRole: who.actorRole,
    noKartu: who.noKartu,
    requestBody: wire,
  };
  if (isBpjsMockMode()) {
    return auditedCall<string>(ctx, async () =>
      Ok({ metaData: { code: "200", message: "Sukses (mock — tanpa cons-id)" }, response: payload.noSep }),
    );
  }
  return auditedCall<string>(ctx, () =>
    callBpjs<string>({
      service: "vclaim",
      method: "PUT",
      path: ENDPOINT_TGL_PULANG,
      body: wire,
      contentType: "application/x-www-form-urlencoded",
    }),
  );
}
