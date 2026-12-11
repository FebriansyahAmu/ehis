// Service BPJS V-Claim — Rujukan Keluar (RS kita merujuk peserta ke faskes lain).
//   • POST   Rujukan/2.0/insert  body {request:{t_rujukan:InsertRujukanPayload}}
//   • DELETE Rujukan/delete      body {request:{t_rujukan:{noRujukan,user}}}
// Layering (R3): rujukanEksternalService → fungsi ini → callBpjs. Dipanggil DI LUAR transaksi DB (R4).
//   • BPJS_MODE=mock (belum ada cons-id) → SELALU SUKSES; No. Rujukan dari counter DB pemanggil
//     (format resmi {PPK}{MMYY}B{6}); respons disusun meniru bentuk V-Claim.
//   • sandbox/prod → callBpjs (x-www-form-urlencoded seperti endpoint V-Claim tulis lain), audited.
// Audit (R9) + PII hash (R14) via auditedCall. Bentuk respons `rujukan.*` = [verifikasi] di sandbox.

import { Ok, type BPJSEnvelope, type BPJSError, type Result } from "@/lib/bpjs/bpjsShared";
import type { InsertRujukanPayload } from "@/lib/bpjs/bpjsContracts";
import { isBpjsMockMode } from "@/lib/bpjs/server/config";
import { callBpjs } from "@/lib/bpjs/server/httpClient";
import { auditedCall, type AuditContext } from "./audit";
import type { BpjsAuditActor } from "./rencanaKontrol";

const ENDPOINT_INSERT = "Rujukan/2.0/insert";
const ENDPOINT_DELETE = "Rujukan/delete";

interface KodeNama { kode: string; nama: string }

/** Respons V-Claim Rujukan/2.0/insert (`response.rujukan`). Kunci `AsalRujukan` memang berhuruf besar. */
export interface InsertRujukanResponse {
  rujukan: {
    AsalRujukan: KodeNama;
    diagnosa: KodeNama;
    noRujukan: string;
    peserta: {
      asuransi?: string | null;
      hakKelas?: string | null;
      jnsPeserta: string;
      kelamin: string;
      nama: string;
      noKartu: string;
      noMr: string;
      tglLahir: string;
    };
    poliTujuan: KodeNama;
    tglBerlakuKunjungan: string;
    tglRencanaKunjungan: string;
    tglRujukan: string;
    tujuanRujukan: KodeNama;
  };
}

/** Data tiruan untuk mode mock — di prod semua ini datang dari BPJS. */
export interface RujukanMockKonteks {
  noRujukan: string;
  tglBerlakuKunjungan: string;
  asal: KodeNama;
  tujuanNama: string;
  poliNama: string;
  diagNama: string;
  peserta: InsertRujukanResponse["rujukan"]["peserta"];
}

export function toRujukanWire(payload: InsertRujukanPayload): { request: { t_rujukan: InsertRujukanPayload } } {
  return { request: { t_rujukan: payload } };
}

export function toRujukanDeleteWire(input: { noRujukan: string; user: string }) {
  return { request: { t_rujukan: { noRujukan: input.noRujukan, user: input.user } } };
}

/** V-Claim Rujukan/2.0/insert — terbitkan rujukan keluar; respons memuat No. Rujukan + masa berlaku. */
export async function insertRujukanVclaim(
  payload: InsertRujukanPayload,
  who: BpjsAuditActor & { noKartu?: string },
  mock: RujukanMockKonteks,
): Promise<Result<BPJSEnvelope<InsertRujukanResponse>, BPJSError>> {
  const wire = toRujukanWire(payload);
  const ctx: AuditContext = {
    service: "vclaim",
    endpoint: ENDPOINT_INSERT,
    method: "POST",
    actor: who.actor,
    actorRole: who.actorRole,
    noKartu: who.noKartu,
    requestBody: wire,
  };
  if (isBpjsMockMode()) {
    return auditedCall<InsertRujukanResponse>(ctx, async () =>
      Ok({
        metaData: { code: "200", message: "Sukses (mock — tanpa cons-id)" },
        response: {
          rujukan: {
            AsalRujukan: mock.asal,
            diagnosa: { kode: payload.diagRujukan, nama: `${payload.diagRujukan} - ${mock.diagNama}` },
            noRujukan: mock.noRujukan,
            peserta: mock.peserta,
            poliTujuan: { kode: payload.poliRujukan, nama: payload.poliRujukan ? `${payload.poliRujukan} - ${mock.poliNama}` : "" },
            tglBerlakuKunjungan: mock.tglBerlakuKunjungan,
            tglRencanaKunjungan: payload.tglRencanaKunjungan,
            tglRujukan: payload.tglRujukan,
            tujuanRujukan: { kode: payload.ppkDirujuk, nama: mock.tujuanNama },
          },
        },
      }),
    );
  }
  return auditedCall<InsertRujukanResponse>(ctx, () =>
    callBpjs<InsertRujukanResponse>({
      service: "vclaim",
      method: "POST",
      path: ENDPOINT_INSERT,
      body: wire,
      contentType: "application/x-www-form-urlencoded",
    }),
  );
}

/** V-Claim Rujukan/delete — hapus rujukan keluar yang sudah terbit. Mock SELALU sukses. */
export async function deleteRujukanVclaim(
  input: { noRujukan: string; user: string },
  who: BpjsAuditActor,
): Promise<Result<BPJSEnvelope<string>, BPJSError>> {
  const wire = toRujukanDeleteWire(input);
  const ctx: AuditContext = {
    service: "vclaim",
    endpoint: ENDPOINT_DELETE,
    method: "DELETE",
    actor: who.actor,
    actorRole: who.actorRole,
    requestBody: wire,
  };
  if (isBpjsMockMode()) {
    return auditedCall<string>(ctx, async () =>
      Ok({ metaData: { code: "200", message: "Sukses (mock — tanpa cons-id)" }, response: input.noRujukan }),
    );
  }
  return auditedCall<string>(ctx, () =>
    callBpjs<string>({
      service: "vclaim",
      method: "DELETE",
      path: ENDPOINT_DELETE,
      body: wire,
      contentType: "application/x-www-form-urlencoded",
    }),
  );
}
