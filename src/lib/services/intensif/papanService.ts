import type { Actor } from "@/lib/auth/actor";
import { canAccessUnit } from "@/lib/auth/careUnit";
import * as defaultDal from "@/lib/dal/intensif/papanDal";
import { Errors } from "@/lib/errors/appError";
import type { PapanIntensifDTO } from "@/lib/schemas/intensif/papan";
import { muatNamaDpjp } from "@/lib/services/dokterKunjungan/namaDpjp";
import { susunPapan } from "./susunPapan";
import { vasoaktifBerjalan, type SumberVasoaktif } from "./vasoaktifBerjalan";

interface Ketergantungan {
  dal?: typeof defaultDal;
  namaDpjp?: typeof muatNamaDpjp;
  muatBatas?: SumberVasoaktif["muatBatas"];
}

export function makePapanService({ dal = defaultDal, namaDpjp = muatNamaDpjp, muatBatas }: Ketergantungan = {}) {
  async function papan(actor: Actor, kini = new Date()): Promise<PapanIntensifDTO> {
    if (!canAccessUnit(actor, "RawatInap")) throw Errors.forbidden("Papan perawatan intensif hanya untuk petugas rawat inap dan intensif");
    const [pasien, ruangan, admisi, pindah] = await Promise.all([
      dal.listPasien(), dal.listRuangan(), dal.listAdmisi(), dal.listPindah(),
    ]);
    const dirawat = pasien.map((p) => p.id);
    const [alokasi, tandaVital, penilaian, obat, nama] = await Promise.all([
      dal.listAlokasi(ruangan.flatMap((r) => r.beds.map((b) => b.id))),
      dal.listTandaVital(dirawat),
      dal.listPenilaian(dirawat),
      vasoaktifBerjalan(dirawat, kini, { listObat: dal.listObat, muatBatas }),
      namaDpjp([...pasien, ...admisi, ...pindah.map((m) => m.kunjungan)].map((k) => k.dpjpId)),
    ]);
    return susunPapan({ pasien, ruangan, admisi, pindah, alokasi, tandaVital, penilaian, obat, namaDpjp: nama }, { petugas: actor, kini });
  }

  return { papan };
}

export const papanService = makePapanService();
