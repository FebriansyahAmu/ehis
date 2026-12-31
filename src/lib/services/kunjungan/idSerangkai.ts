import * as rawatDal from "@/lib/dal/intensif/rawatDal";

export type SumberRawat = Pick<typeof rawatDal, "listAsalIgd">;

export async function idSerangkai(kunjunganId: string, rawat: SumberRawat = rawatDal): Promise<string[]> {
  const [asal] = await rawat.listAsalIgd([kunjunganId]);
  return asal ? [asal.igd.id, kunjunganId] : [kunjunganId];
}
