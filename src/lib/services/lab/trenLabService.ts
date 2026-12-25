import * as trenLabDal from "@/lib/dal/lab/trenLabDal";
import { Errors } from "@/lib/errors/appError";
import { susunTren } from "@/lib/lab/trenHasil";
import type { TrenLabDTO } from "@/lib/schemas/lab/trenLab";

const MAKS_ORDER = 30;

const waktuSampel = (order: { diterimaAt: Date | null; createdAt: Date }) =>
  (order.diterimaAt ?? order.createdAt).toISOString();

export function makeTrenLabService(dal: Pick<typeof trenLabDal, "pasienOrder" | "hasilPasien"> = trenLabDal) {
  async function muat(labOrderId: string): Promise<TrenLabDTO> {
    const ini = await dal.pasienOrder(labOrderId);
    if (!ini) throw Errors.notFound("Order lab tidak ditemukan");
    const orders = await dal.hasilPasien(ini.kunjungan.patientId, labOrderId, MAKS_ORDER);
    return {
      labOrderId,
      kunjunganId: ini.kunjunganId,
      waktu: waktuSampel(ini),
      parameter: susunTren(
        orders.flatMap(({ results: [hasil], ...order }) =>
          hasil && (hasil.validatedAt || order.id === labOrderId)
            ? [{
                id: order.id,
                noOrder: order.kunjungan.noKunjungan,
                waktu: waktuSampel(order),
                divalidasi: hasil.validatedAt !== null,
                nilai: hasil.values,
              }]
            : [],
        ),
      ),
    };
  }

  return { muat };
}

export const trenLabService = makeTrenLabService();
