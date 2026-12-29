import type { Tx } from "@/lib/db/prisma";
import type { SpriInput } from "@/lib/schemas/disposisi/disposisi";
import { cariDpjp, pastikanDpjp, type DpjpTerdaftar } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import { resolvePoliBpjs } from "@/lib/spri/smfPoli";

export interface DpjpSpri {
  dpjpNama: string;
  dpjpPegawaiId: string | null;
  smfSpesialistik: string | null;
  poliKode: string | null;
  poliNama: string | null;
}

const MEDAN = "dpjpPegawaiId";

function dariDokter({ pegawaiId, nama, spesialistik }: DpjpTerdaftar): DpjpSpri {
  const poli = resolvePoliBpjs(spesialistik);
  return {
    dpjpNama: nama,
    dpjpPegawaiId: pegawaiId,
    smfSpesialistik: spesialistik,
    poliKode: poli?.kode ?? null,
    poliNama: poli?.nama ?? null,
  };
}

export async function dpjpBaru({ dpjpPegawaiId, dpjpNama }: Pick<SpriInput, "dpjpPegawaiId" | "dpjpNama">, tx?: Tx): Promise<DpjpSpri> {
  if (dpjpPegawaiId) return dariDokter(await pastikanDpjp(dpjpPegawaiId, MEDAN, tx));
  return { dpjpNama, dpjpPegawaiId: null, smfSpesialistik: null, poliKode: null, poliNama: null };
}

export async function dpjpRevisi(tersimpan: DpjpSpri, pegawaiId: string | undefined): Promise<DpjpSpri> {
  const { dpjpNama, dpjpPegawaiId, smfSpesialistik, poliKode, poliNama } = tersimpan;
  const tetap = { dpjpNama, dpjpPegawaiId, smfSpesialistik, poliKode, poliNama };
  if (!pegawaiId) return tetap;
  if (pegawaiId !== dpjpPegawaiId) return dariDokter(await pastikanDpjp(pegawaiId, MEDAN));
  const dokter = await cariDpjp(pegawaiId);
  return dokter ? dariDokter(dokter) : tetap;
}
