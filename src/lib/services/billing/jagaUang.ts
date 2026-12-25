import { galatPerubahanUang } from "@/lib/billing/uangPasien";
import * as paymentDal from "@/lib/dal/billing/paymentDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";

interface Perubahan {
  perubahan: number;
  tagihan?: number;
}

export async function pastikanUangBolehBerubah(kunjunganId: string, { perubahan, tagihan }: Perubahan, tx?: Tx): Promise<void> {
  const status = await kunjunganDal.kunci(kunjunganId, tx);
  if (!status) throw Errors.notFound("Kunjungan tidak ditemukan");
  const diterima = await paymentDal.jumlahDiterima(kunjunganId, tx);
  const galat = galatPerubahanUang({ kunjunganBatal: status === "Cancelled", diterima, perubahan, tagihan });
  if (galat) throw Errors.forbiddenState(galat);
}
