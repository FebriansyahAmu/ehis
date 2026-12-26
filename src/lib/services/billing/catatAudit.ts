import type { Prisma } from "@/generated/prisma/client";
import type { Actor } from "@/lib/auth/actor";
import * as auditLogDal from "@/lib/dal/billing/auditLogDal";
import type { Tx } from "@/lib/db/prisma";
import type { AuditDiffDTO, AuditTargetDTO } from "@/lib/schemas/billing/audit";

export interface AuditMeta {
  diff?: AuditDiffDTO[];
  target?: AuditTargetDTO;
}

export interface AuditEntry {
  action: string;
  summary: string;
  amount?: number | null;
  reason?: string | null;
  noKwitansi?: string | null;
  meta?: AuditMeta;
}

export async function catatAudit(
  tx: Tx | undefined, invoiceId: string, kunjunganId: string, actor: Actor, actorNama: string, { meta, ...isi }: AuditEntry,
): Promise<void> {
  await auditLogDal.create({
    invoiceId,
    kunjunganId,
    actorNama,
    actorRole: actor.roles[0] ?? null,
    actorUserId: actor.userId,
    ...isi,
    meta: meta && (meta as unknown as Prisma.InputJsonValue),
  }, tx);
}
