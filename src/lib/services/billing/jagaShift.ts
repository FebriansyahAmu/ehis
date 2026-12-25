import type { Actor } from "@/lib/auth/actor";
import * as shiftDal from "@/lib/dal/billing/shiftDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";

export async function pastikanShiftBerjalan(shiftId: string, actor: Actor, tx: Tx): Promise<void> {
  const shift = await shiftDal.kunci(shiftId, tx);
  if (shift?.authorUserId !== actor.userId) throw Errors.forbiddenState("Shift kasir ini bukan milik Anda");
  if (shift.status !== "Open") throw Errors.forbiddenState("Shift kasir sudah ditutup. Buka shift baru dulu");
}

export async function pastikanKwitansiBisaBatal({ id, nominal }: { id: string; nominal: number }, tx: Tx): Promise<void> {
  if ((await shiftDal.kunciPenerima(id, tx)) !== "Closed") return;
  const koreksi = nominal < 0
    ? "Bila uangnya ternyata tidak dikembalikan, catat lagi lewat Terima Pembayaran di Kasir"
    : "Catat pengembalian uangnya lewat Refund di Kasir";
  throw Errors.forbiddenState(`Shift yang mencatat kwitansi ini sudah ditutup dan laporan kasnya sudah tetap. ${koreksi}`);
}
