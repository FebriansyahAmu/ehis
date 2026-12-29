import type { Actor } from "@/lib/auth/actor";
import { decryptPii } from "@/lib/crypto/pii";
import * as patientDal from "@/lib/dal/patientDal";
import * as spriDal from "@/lib/dal/spri/spriDal";
import type { Tx } from "@/lib/db/prisma";
import type { SpriInput } from "@/lib/schemas/disposisi/disposisi";
import { dpjpBaru } from "./dpjpSpri";
import { issueSpriRef } from "./spriBpjsMock";

async function noKartuBpjs(patientId: string, tx?: Tx): Promise<string | null> {
  const pasien = await patientDal.findById(patientId, tx);
  const bpjs = pasien?.penjamin.find((p) => (p.tipe === "BPJS_Non_PBI" || p.tipe === "BPJS_PBI") && p.nomorEnc);
  return bpjs?.nomorEnc ? decryptPii(bpjs.nomorEnc) : null;
}

export async function terbitkanSpri(
  { kunjungan, spri, penerbit, actor }: {
    kunjungan: { id: string; patientId: string };
    spri: SpriInput;
    penerbit: string;
    actor: Actor;
  },
  tx?: Tx,
) {
  const dpjp = await dpjpBaru(spri, tx);
  const noKartu = (await noKartuBpjs(kunjungan.patientId, tx)) ?? spri.noKartu;
  const noReferensi = await issueSpriRef({
    noKartu,
    dpjpPegawaiId: dpjp.dpjpPegawaiId,
    poliKontrol: dpjp.poliKode ?? undefined,
    tglRencanaKontrol: spri.tglRencanaRawat,
    user: penerbit,
    actor: actor.userId,
    actorRole: actor.roles[0] ?? "registration",
  });
  return spriDal.create({
    ...dpjp,
    kunjunganId: kunjungan.id,
    noKartu,
    tglRencanaRawat: new Date(spri.tglRencanaRawat),
    jenisPerawatan: spri.jenisPerawatan,
    indikasi: spri.indikasi,
    keterangan: spri.keterangan || null,
    noReferensi,
    status: noReferensi ? "Terbit" : "MenungguRef",
    user: penerbit,
    createdByUserId: actor.userId,
  }, tx);
}
