import "server-only";

import { Ok, type BPJSError } from "@/lib/bpjs/bpjsShared";
import { getBpjsConfig } from "@/lib/bpjs/server/config";
import { callBpjs } from "@/lib/bpjs/server/httpClient";
import { consumeRateLimit } from "@/lib/bpjs/server/rateLimit";
import type { TaskId } from "@/lib/schemas/antrean/nilai";
import { auditedCall, type AuditContext } from "./audit";

const ENDPOINT = { tambah: "antrean/add", waktu: "antrean/updatewaktu" } as const;
const PELAKU = { actor: "sistem:antrean", actorRole: "system" } as const;

export interface PayloadTambahAntrean {
  kodebooking: string;
  jenispasien: "JKN" | "NON JKN";
  nomorkartu: string;
  nik: string;
  nohp: string;
  kodepoli: string;
  namapoli: string;
  pasienbaru: 0 | 1;
  norm: string;
  tanggalperiksa: string;
  kodedokter: number;
  namadokter: string;
  jampraktek: string;
  jeniskunjungan: number;
  nomorreferensi: string;
  nomorantrean: string;
  angkaantrean: number;
  estimasidilayani: number;
  sisakuotajkn: number;
  kuotajkn: number;
  sisakuotanonjkn: number;
  kuotanonjkn: number;
  keterangan: string;
}

export interface PayloadWaktu {
  kodebooking: string;
  taskid: TaskId;
  waktu: number;
}

export type HasilAntreanRs = { ok: true } | { ok: false; kode: string | null; pesan: string; bisaDiulang: boolean };

const gagalDari = (e: BPJSError): HasilAntreanRs => ({
  ok: false,
  kode: e.type === "BPJSMetaError" ? e.code : null,
  pesan: "message" in e ? e.message : e.type,
  bisaDiulang: "retryable" in e && e.retryable,
});

async function kirim(
  path: string,
  body: PayloadTambahAntrean | PayloadWaktu,
  identitas: Pick<AuditContext, "noKartu" | "nik"> = {},
): Promise<HasilAntreanRs> {
  const { mode, consId } = getBpjsConfig();
  const tiruan = mode === "mock";
  if (!tiruan && !consumeRateLimit(consId).ok) {
    return { ok: false, kode: null, pesan: "Kuota harian panggilan BPJS sudah habis", bisaDiulang: true };
  }
  const ctx: AuditContext = {
    service: "antrean",
    endpoint: path,
    method: "POST",
    ...PELAKU,
    ...identitas,
    requestBody: body,
  };
  const hasil = await auditedCall<unknown>(ctx, async () =>
    tiruan
      ? Ok({ metaData: { code: "200", message: "Ok (mock)" } })
      : callBpjs<unknown>({ service: "antrean", method: "POST", path, body }),
  );
  return hasil.ok ? { ok: true } : gagalDari(hasil.error);
}

export const tambahAntrean = (p: PayloadTambahAntrean): Promise<HasilAntreanRs> =>
  kirim(ENDPOINT.tambah, p, { noKartu: p.nomorkartu || undefined, nik: p.nik });

export const perbaruiWaktu = (p: PayloadWaktu): Promise<HasilAntreanRs> => kirim(ENDPOINT.waktu, p);
