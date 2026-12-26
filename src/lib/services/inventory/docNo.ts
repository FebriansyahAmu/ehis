// Dipakai GRN (penerimaan), TRF (transfer), DST (distribusi), OPN (opname).

import { type Tx } from "@/lib/db/prisma";
import { nextDocSeq } from "@/lib/dal/inventory/counterDal";
import { rsKodeBulan } from "@/lib/time/rsTime";

/** Nomor dokumen berikutnya untuk `kind` (mis. "GRN") dalam transaksi. */
export async function nextDocNo(kind: string, tx: Tx, now: Date = new Date()): Promise<string> {
  const periode = rsKodeBulan(now);
  const seq = await nextDocSeq(kind, periode, tx);
  return `${kind}-${periode}${String(seq).padStart(3, "0")}`;
}
