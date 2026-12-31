import * as defaultDal from "@/lib/dal/farmasi/hasilPantauDal";
import { hasilTerakhir, spesimenBukanDarah, type HasilPasien } from "@/lib/farmasi/klinis/hasilTerakhir";
import type { HasilTerakhirDTO, ParameterDicari } from "@/lib/schemas/farmasi/klinis";

type OrderLab = Awaited<ReturnType<typeof defaultDal.listHasilLab>>[number];

const JENIS_POCT = "POCT";

const nilaiOrder = ({ results: [hasil] }: OrderLab) => hasil?.values ?? [];

function dariLab(order: OrderLab, spesimen: ReadonlyMap<string, string>): HasilPasien[] {
  const asal = order.jenis === JENIS_POCT ? "POCT" as const : "Lab" as const;
  const waktu = (order.diterimaAt ?? order.createdAt).toISOString();
  return nilaiOrder(order).flatMap(({ nama, satuan, nilai, kategori, labTestId }) => {
    const keterangan = `${kategori} ${spesimen.get(labTestId ?? "") ?? ""}`;
    return nilai?.trim() ? [{ asal, nama, satuan, nilai: nilai.trim(), waktu, spesimen: spesimenBukanDarah(keterangan) }] : [];
  });
}

export interface PasienDipantau {
  kunjunganIds: readonly string[];
  patientId: string;
}

export function makeHasilPantauService({ dal = defaultDal }: { dal?: typeof defaultDal } = {}) {
  async function muat(
    { kunjunganIds, patientId }: PasienDipantau, parameter: readonly ParameterDicari[], sejak?: Date,
  ): Promise<HasilTerakhirDTO[]> {
    const [order, vital] = await Promise.all([dal.listHasilLab(patientId, sejak), dal.vitalTerakhir(kunjunganIds)]);
    const spesimen = await dal.spesimenTes([...new Set(order.flatMap(nilaiOrder).flatMap((n) => n.labTestId ?? []))]);
    return hasilTerakhir(parameter, {
      lab: order.flatMap((o) => dariLab(o, spesimen)),
      vital: vital && { ...vital, waktu: vital.waktuObservasi.toISOString() },
    });
  }

  return { muat };
}

export const hasilPantauService = makeHasilPantauService();
