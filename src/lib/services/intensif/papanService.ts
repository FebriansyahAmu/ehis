import type { Actor } from "@/lib/auth/actor";
import { canAccessUnit } from "@/lib/auth/careUnit";
import * as defaultDal from "@/lib/dal/intensif/papanDal";
import { Errors } from "@/lib/errors/appError";
import type { ObatDiresepkan } from "@/lib/intensif/vasoaktif";
import { resepBerlaku } from "@/lib/resep/henti";
import { batasDurasi } from "@/lib/resep/obatBerjalan";
import type { PapanIntensifDTO } from "@/lib/schemas/intensif/papan";
import { muatNamaDpjp } from "@/lib/services/dokterKunjungan/namaDpjp";
import { susunPapan } from "./susunPapan";

interface Ketergantungan {
  dal?: typeof defaultDal;
  namaDpjp?: typeof muatNamaDpjp;
}

type BarisObat = Awaited<ReturnType<typeof defaultDal.listObat>>[number];

function masihBerjalan({ durasiHari, order }: BarisObat, kini: Date): boolean {
  if (!resepBerlaku(order.status)) return false;
  if (order.kunjungan.unit === "RawatInap") return true;
  const batas = batasDurasi(order.createdAt, durasiHari);
  return batas === null || batas > kini;
}

export function makePapanService({ dal = defaultDal, namaDpjp = muatNamaDpjp }: Ketergantungan = {}) {
  async function obatBerjalan(kunjunganIds: string[], kini: Date): Promise<Map<string, ObatDiresepkan[]>> {
    const obat = (await dal.listObat(kunjunganIds)).filter((o) => masihBerjalan(o, kini));
    return Map.groupBy(obat, ({ order }) => order.kunjunganId);
  }

  async function papan(actor: Actor, kini = new Date()): Promise<PapanIntensifDTO> {
    if (!canAccessUnit(actor, "RawatInap")) throw Errors.forbidden("Papan perawatan intensif hanya untuk petugas rawat inap dan intensif");
    const [pasien, ruangan, admisi, pindah] = await Promise.all([
      dal.listPasien(), dal.listRuangan(), dal.listAdmisi(), dal.listPindah(),
    ]);
    const dirawat = pasien.map((p) => p.id);
    const [alokasi, tandaVital, obat, nama] = await Promise.all([
      dal.listAlokasi(ruangan.flatMap((r) => r.beds.map((b) => b.id))),
      dal.listTandaVital(dirawat),
      obatBerjalan(dirawat, kini),
      namaDpjp([...pasien, ...admisi, ...pindah.map((m) => m.kunjungan)].map((k) => k.dpjpId)),
    ]);
    return susunPapan({ pasien, ruangan, admisi, pindah, alokasi, tandaVital, obat, namaDpjp: nama }, { petugas: actor, kini });
  }

  return { papan };
}

export const papanService = makePapanService();
