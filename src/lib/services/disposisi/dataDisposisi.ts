import type { Actor } from "@/lib/auth/actor";
import type { Tx } from "@/lib/db/prisma";
import * as spriDal from "@/lib/dal/spri/spriDal";
import { Errors } from "@/lib/errors/appError";
import type { DisposisiInput } from "@/lib/schemas/disposisi/disposisi";
import type { KematianDTO, KematianInput } from "@/lib/schemas/disposisi/kematian";
import { dokterPenanggung, pastikanDokter } from "@/lib/services/dokterKunjungan/dokterKunjunganService";

async function dataKematian({ pemeriksaId, ...isi }: KematianInput): Promise<KematianDTO> {
  return { ...isi, pemeriksa: await pastikanDokter(pemeriksaId, "Dokter yang menyatakan meninggal", "kematian.pemeriksaId") };
}

export async function dataDisposisi(
  { id, dpjpId }: { id: string; dpjpId: string | null }, { jenis, spri, dokterId, kematian }: DisposisiInput, actor: Actor, tx: Tx,
) {
  if (jenis === "Rawat_Inap" && !spri && !(await spriDal.pernahTerbit(id, tx))) {
    throw Errors.validation("Surat perintah rawat inap belum diterbitkan. Terbitkan dulu di tab Pasien Pulang atau Disposisi");
  }
  return {
    dokter: dokterId ? await pastikanDokter(dokterId, "Dokter penanggung jawab", "dokterId") : await dokterPenanggung(dpjpId, actor),
    kematian: jenis === "Meninggal" && kematian ? await dataKematian(kematian) : undefined,
  };
}
