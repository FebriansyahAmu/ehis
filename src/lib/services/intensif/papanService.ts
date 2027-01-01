import type { Actor } from "@/lib/auth/actor";
import { canAccessUnit } from "@/lib/auth/careUnit";
import * as defaultDal from "@/lib/dal/intensif/papanDal";
import { Errors } from "@/lib/errors/appError";
import type { PapanIntensifDTO } from "@/lib/schemas/intensif/papan";
import { muatNamaDpjp } from "@/lib/services/dokterKunjungan/namaDpjp";
import { pindahRuanganAt, ringkasBanyak, type DaftarRingkas } from "@/lib/services/batasTerapi/statusBerlaku";
import { rangkaiRawat } from "./rawatIntensif";
import { susunPapan } from "./susunPapan";
import { vasoaktifBerjalan, type SumberVasoaktif } from "./vasoaktifBerjalan";

interface Ketergantungan {
  dal?: typeof defaultDal;
  namaDpjp?: typeof muatNamaDpjp;
  muatBatas?: SumberVasoaktif["muatBatas"];
  daftarRingkas?: DaftarRingkas;
}

export function makePapanService({ dal = defaultDal, namaDpjp = muatNamaDpjp, muatBatas, daftarRingkas }: Ketergantungan = {}) {
  async function papan(actor: Actor, kini = new Date()): Promise<PapanIntensifDTO> {
    if (!canAccessUnit(actor, "RawatInap")) throw Errors.forbidden("Papan perawatan intensif hanya untuk petugas rawat inap dan intensif");
    const [dirawatKini, ruangan, admisi, pindah, berkriteria, perluKonfirmasi] = await Promise.all([
      dal.listPasien(), dal.listRuangan(), dal.listAdmisi(), dal.listPindah(), dal.listJenisBerkriteria(),
      actor.pegawaiId ? dal.listPerluKonfirmasi(actor.pegawaiId) : [],
    ]);
    const menunggu = [...admisi, ...pindah.map((m) => m.kunjungan)];
    const asalIgd = await dal.listAsalIgd([...new Set([...dirawatKini, ...menunggu].filter((k) => k.unit === "RawatInap").map((k) => k.id))]);
    const pasien = dirawatKini.map((p) => ({ ...p, rangkaian: rangkaiRawat(p, asalIgd) }));
    const dirawat = pasien.flatMap((p) => p.rangkaian.kunjunganIds);
    const [alokasi, pengukuran, terakhirDiukur, rencana, oksigen, penilaian, obat, resusitasi, nama] = await Promise.all([
      dal.listAlokasi(ruangan.flatMap((r) => r.beds.map((b) => b.id))),
      dal.pengukuranTerbaru(dirawat, ["td", "mapArteri", "spo2"]),
      dal.terakhirDiukur(dirawat),
      dal.listRencana(dirawat),
      dal.listOksigen(dirawat),
      dal.listPenilaian([...new Set([...dirawat, ...menunggu.map((k) => k.id)])]),
      vasoaktifBerjalan(pasien.map((p) => p.rangkaian.kunjunganIds), kini, { listObat: dal.listObat, muatBatas }),
      ringkasBanyak(pasien.map(({ id, patientId, rangkaian, mutasi }) => ({
        kunjunganId: id, patientId, kunjunganIds: rangkaian.kunjunganIds, pindahAt: pindahRuanganAt(mutasi),
      })), daftarRingkas),
      namaDpjp([...pasien, ...menunggu].map((k) => k.dpjpId)),
    ]);
    return susunPapan(
      {
        pasien: pasien.map((p, i) => ({ ...p, resusitasi: resusitasi[i] })),
        ruangan, admisi, pindah, asalIgd, berkriteria, perluKonfirmasi, alokasi, pengukuran, terakhirDiukur, rencana, oksigen, penilaian, obat,
        namaDpjp: nama,
      },
      { petugas: actor, kini },
    );
  }

  return { papan };
}

export const papanService = makePapanService();
