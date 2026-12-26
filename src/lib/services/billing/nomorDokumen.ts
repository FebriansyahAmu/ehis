import { nextSeq } from "@/lib/dal/billing/billingCounterDal";
import type { Tx } from "@/lib/db/prisma";
import { rsDayKey } from "@/lib/time/rsTime";

type JenisDokumen = "INV" | "KW" | "NK" | "STR";

export async function nomorDokumen(jenis: JenisDokumen, tx?: Tx): Promise<string> {
  const [tahun, bulan] = rsDayKey(new Date()).split("-");
  const urut = await nextSeq(jenis, `${tahun}${bulan}`, tx);
  return `${jenis}/${tahun}/${bulan}/${String(urut).padStart(5, "0")}`;
}
