import { z } from "zod";
import type { Jawaban } from "@/lib/intensif/jawaban";
import { ARAH, type Arah } from "@/lib/intensif/kriteria/kriteria";
import { TINGKAT_PRIORITAS, type Butir, type Prioritas } from "@/lib/intensif/kriteria/penilaian";
import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import { MAKS_KRITERIA, type KriteriaIntensifDTO } from "@/lib/schemas/master/kriteriaIntensif";

export const MAKS_ALASAN = 500;

export const PenilaianParam = z.object({ id: z.uuid() });
export const PenilaianItemParam = z.object({ id: z.uuid(), itemId: z.uuid() });

const Sidik = z.string().length(64);

export const IsianKeputusan = z.strictObject({
  terpenuhi: z.array(z.string().max(40)).max(MAKS_KRITERIA),
  prioritas: z.literal(TINGKAT_PRIORITAS).nullable(),
  alasan: z.string().trim().max(MAKS_ALASAN, `Paling banyak ${MAKS_ALASAN} huruf`),
  dokterPegawaiId: z.uuid().nullable(),
  sidik: Sidik.nullable(),
});

export const SimpanPenilaianInput = IsianKeputusan.extend({
  arah: z.enum(ARAH),
  sidik: Sidik,
  memenuhi: z.boolean({ error: "Pilih keputusannya" }),
});
export type SimpanPenilaianInput = z.infer<typeof SimpanPenilaianInput>;

export interface ButirDinilai extends Butir {
  terpenuhi: boolean;
}

export interface PenilaianIntensifDTO {
  id: string;
  arah: Arah;
  jawaban: Jawaban | null;
  mutasiId: string | null;
  darurat: boolean;
  jenis: JenisIntensif;
  ruanganNama: string;
  kriteriaVersi: number | null;
  nomorSk: string | null;
  butir: ButirDinilai[];
  memenuhi: boolean | null;
  prioritas: Prioritas | null;
  alasan: string | null;
  penilai: string;
  dokter: string;
  dokterPegawaiId: string;
  disetujuiAt: string | null;
  dinilaiAt: string;
}

export interface BahanPenilaianDTO {
  kriteria: Pick<KriteriaIntensifDTO, "id" | "status" | "pengesahan">;
  masuk: Butir[];
  keluar: Butir[];
  sidik: string;
}

export interface PenilaianStateDTO {
  tempat: { nama: string; jenis: JenisIntensif; masukAt: string; mutasiId: string | null } | null;
  bahan: BahanPenilaianDTO | null;
  dokterSendiri: { pegawaiId: string; nama: string } | null;
  riwayat: PenilaianIntensifDTO[];
}
