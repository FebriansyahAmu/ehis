import { z } from "zod";
import { JAWABAN } from "@/lib/intensif/jawaban";
import type { AreaRawat } from "@/lib/kunjungan/areaRawat";
import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { RingkasResusitasiDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { DokterKunjunganDTO } from "@/lib/schemas/dokterKunjungan/dokterKunjungan";
import type { BedState, LembarTransferData } from "@/lib/schemas/mutasi";
import type { JawabanIntensifDTO } from "./jawaban";
import { IsianKeputusan, type PenilaianStateDTO } from "./penilaian";

export const PermintaanParam = z.object({ kunjunganId: z.uuid() });

const MutasiId = z.uuid().nullable();

export const JawabInput = IsianKeputusan.extend({
  mutasiId: MutasiId,
  jawabanSebelumnya: z.uuid().nullable(),
  jawaban: z.enum(JAWABAN, { error: "Pilih jawabannya" }),
  nilaiKriteria: z.boolean(),
  bedId: z.uuid().nullable(),
});
export type JawabInput = z.infer<typeof JawabInput>;

export const TibaInput = z.strictObject({ mutasiId: MutasiId });
export type TibaInput = z.infer<typeof TibaInput>;

export interface BedPilihanDTO {
  id: string;
  kode: string;
  nama: string;
  state: BedState;
}

export interface PermintaanIntensifDTO {
  cara: "admisi" | "pindah";
  mutasiId: string | null;
  jenis: JenisIntensif;
  ruanganNama: string;
  asal: string | null;
  diagnosa: string | null;
  alasan: string | null;
  catatan: string | null;
  dimintaOleh: string | null;
  dimintaAt: string;
  lembarTransfer: LembarTransferData | null;
  noSep: string | null;
  bedId: string | null;
  bed: BedPilihanDTO[];
}

export interface PermintaanStateDTO extends Pick<PenilaianStateDTO, "bahan" | "dokterSendiri"> {
  permintaan: PermintaanIntensifDTO;
  rekamPengirim: { kunjunganId: string; area: AreaRawat } | null;
  resusitasi: RingkasResusitasiDTO;
  jawaban: JawabanIntensifDTO | null;
  dokter: DokterKunjunganDTO[];
}
