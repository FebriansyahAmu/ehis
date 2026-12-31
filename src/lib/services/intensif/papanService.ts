import type { Actor } from "@/lib/auth/actor";
import { canAccessUnit } from "@/lib/auth/careUnit";
import * as defaultDal from "@/lib/dal/intensif/papanDal";
import { Errors } from "@/lib/errors/appError";
import { termasukVasoaktif, type ObatDiresepkan } from "@/lib/intensif/vasoaktif";
import { resepBerlaku } from "@/lib/resep/henti";
import type { PapanIntensifDTO } from "@/lib/schemas/intensif/papan";
import { muatNamaDpjp } from "@/lib/services/dokterKunjungan/namaDpjp";
import { penilaiBatas, type PenilaiBatas } from "@/lib/services/obat/batasObatService";
import { susunPapan } from "./susunPapan";

interface Ketergantungan {
  dal?: typeof defaultDal;
  namaDpjp?: typeof muatNamaDpjp;
  muatBatas?: (kodeObat: readonly string[]) => Promise<PenilaiBatas>;
}

type BarisObat = Awaited<ReturnType<typeof defaultDal.listObat>>[number];

function masihBerjalan(obat: BarisObat, nilaiBatas: PenilaiBatas, kini: Date): boolean {
  const batas = nilaiBatas(obat, obat.order.createdAt);
  if (batas === null || batas.sampai > kini) return true;
  return obat.order.kunjungan.unit === "RawatInap" && !batas.otomatis;
}

export function makePapanService({ dal = defaultDal, namaDpjp = muatNamaDpjp, muatBatas = penilaiBatas }: Ketergantungan = {}) {
  async function vasoaktifBerjalan(kunjunganIds: string[], kini: Date): Promise<Map<string, ObatDiresepkan[]>> {
    const obat = (await dal.listObat(kunjunganIds)).filter((o) => resepBerlaku(o.order.status) && termasukVasoaktif(o));
    if (obat.length === 0) return new Map();
    const nilaiBatas = await muatBatas(obat.map(({ kodeObat }) => kodeObat));
    return Map.groupBy(obat.filter((o) => masihBerjalan(o, nilaiBatas, kini)), ({ order }) => order.kunjunganId);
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
      vasoaktifBerjalan(dirawat, kini),
      namaDpjp([...pasien, ...admisi, ...pindah.map((m) => m.kunjungan)].map((k) => k.dpjpId)),
    ]);
    return susunPapan({ pasien, ruangan, admisi, pindah, alokasi, tandaVital, obat, namaDpjp: nama }, { petugas: actor, kini });
  }

  return { papan };
}

export const papanService = makePapanService();
