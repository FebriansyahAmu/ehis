import { listAsalIgd } from "@/lib/dal/intensif/rawatDal";
import type { ResepOrderDTO } from "@/lib/schemas/resep/resep";
import { belumLewat, resepBerjalan } from "./resepBerjalan";
import { toResepDTO } from "./resepDto";

async function daftar(ranapId: string, kini = new Date()): Promise<ResepOrderDTO[]> {
  const [asal] = await listAsalIgd([ranapId]);
  if (!asal) return [];
  const { resep, batas } = await resepBerjalan(asal.igd.id, belumLewat(kini));
  return resep.map((r) => toResepDTO(r, { batas }));
}

export const obatAsalIgdService = { daftar };
