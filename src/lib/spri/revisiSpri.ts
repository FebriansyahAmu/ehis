import type { DpjpTersediaDTO } from "@/lib/schemas/bpjs/dpjpMapping";
import type { EditSpriInput, SpriDTO, SpriJenisPerawatan } from "@/lib/schemas/disposisi/disposisi";
import { tanggalKalender } from "@/lib/time/localTime";
import { resolvePoliBpjs } from "./smfPoli";

export interface IsianRevisi {
  dpjpPegawaiId: string;
  tglRencanaRawat: string;
  jenisPerawatan: SpriJenisPerawatan;
  indikasi: string;
  keterangan: string;
}

export interface PerubahanSpri {
  medan: string;
  dari?: string;
  ke?: string;
}

export interface TujuanSpri {
  dpjp: string;
  smf: string | null;
  poli: string | null;
}

const KOSONG = "belum ada";

const poliTersimpan = ({ poliNama, poliKode }: Pick<SpriDTO, "poliNama" | "poliKode">): string | null =>
  poliNama && poliKode ? `${poliNama} (${poliKode})` : poliNama;

export const dariSpri = (spri: SpriDTO): IsianRevisi => ({
  dpjpPegawaiId: spri.dpjpPegawaiId ?? "",
  tglRencanaRawat: spri.tglRencanaRawat,
  jenisPerawatan: spri.jenisPerawatan as SpriJenisPerawatan,
  indikasi: spri.indikasi,
  keterangan: spri.keterangan ?? "",
});

export const keRevisi = ({ dpjpPegawaiId, ...isian }: IsianRevisi, version: number): EditSpriInput => ({
  ...isian,
  dpjpPegawaiId: dpjpPegawaiId || undefined,
  version,
});

export function tujuanSpri(spri: SpriDTO, dokter: DpjpTersediaDTO | undefined): TujuanSpri {
  if (!dokter) return { dpjp: spri.dpjpNama, smf: spri.smfSpesialistik, poli: poliTersimpan(spri) };
  const poli = resolvePoliBpjs(dokter.spesialistik);
  return { dpjp: dokter.nama, smf: dokter.spesialistik, poli: poli && `${poli.nama} (${poli.kode})` };
}

const bila = <T>(benar: boolean, isi: T): T[] => (benar ? [isi] : []);

export function peringatanDpjp(
  spri: SpriDTO,
  { dpjpPegawaiId }: IsianRevisi,
  { poli }: TujuanSpri,
  semuaDokter: readonly DpjpTersediaDTO[] | null,
): string[] {
  const dokter = semuaDokter?.find((d) => d.pegawaiId === dpjpPegawaiId);
  const pesertaBpjs = Boolean(spri.noKartu);
  return [
    ...bila(!dpjpPegawaiId || (semuaDokter !== null && !dokter), "Nama dokter di SPRI ini tidak tertaut ke data dokter. Pilih dokternya dari daftar."),
    ...bila(dokter?.aktif === false, "Dokter ini sudah tidak aktif di data dokter. Pilih dokter lain bila perlu."),
    ...bila(pesertaBpjs && !poli, "Poli tujuan akan dikirim kosong ke BPJS, karena dokter ini dokter umum atau spesialistiknya belum diisi."),
    ...bila(pesertaBpjs && dokter?.kodeBpjs === null, "Dokter ini belum punya kode DPJP BPJS. Minta admin mengisinya di Mapping Hub, bagian DPJP BPJS."),
  ];
}

export function perubahanSpri(spri: SpriDTO, isian: IsianRevisi, tujuan: TujuanSpri): PerubahanSpri[] {
  const poliLama = poliTersimpan(spri);
  const dpjpBeda = isian.dpjpPegawaiId !== (spri.dpjpPegawaiId ?? "") || tujuan.dpjp !== spri.dpjpNama;
  return [
    ...bila(dpjpBeda, { medan: "DPJP", dari: spri.dpjpNama, ke: tujuan.dpjp }),
    ...bila(tujuan.poli !== poliLama, { medan: "Poli tujuan", dari: poliLama ?? KOSONG, ke: tujuan.poli ?? KOSONG }),
    ...bila(isian.tglRencanaRawat !== spri.tglRencanaRawat, {
      medan: "Tanggal rencana rawat",
      dari: tanggalKalender(spri.tglRencanaRawat),
      ke: tanggalKalender(isian.tglRencanaRawat),
    }),
    ...bila(isian.jenisPerawatan !== spri.jenisPerawatan, { medan: "Jenis perawatan", dari: spri.jenisPerawatan, ke: isian.jenisPerawatan }),
    ...bila(isian.indikasi.trim() !== spri.indikasi, { medan: "Indikasi rawat inap" }),
    ...bila(isian.keterangan.trim() !== (spri.keterangan ?? ""), { medan: "Keterangan" }),
  ];
}
