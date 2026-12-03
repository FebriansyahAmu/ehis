// auditDal — jejak panggilan E-Klaim (C-S07, EKL-R9). Append-only; TANPA isi payload.

import { db } from "@/lib/db/prisma";

export interface AuditEklaimInsert {
  klaimId: string | null;
  method: string;
  noSepHash: string | null;
  requestHash: string | null;
  sukses: boolean;
  kode: string | null;
  errorNo: string | null;
  galatKelas: string | null;
  durasiMs: number;
  percobaan: number;
  actor: string;
  actorRole: string;
  actorNama: string | null;
  mode: string;
}

export function insert(row: AuditEklaimInsert) {
  return db().eklaimAuditLog.create({ data: row });
}

export function listByKlaim(klaimId: string, limit = 60) {
  return db().eklaimAuditLog.findMany({ where: { klaimId }, orderBy: { at: "desc" }, take: limit });
}
