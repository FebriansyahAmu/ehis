import { z } from "zod";

export const JENIS_KEMATIAN = ["Wajar", "Tidak wajar", "Belum ditentukan"] as const;
export type JenisKematian = (typeof JENIS_KEMATIAN)[number];

export const BATAS_KEMATIAN = { sebab: 500, pendek: 160, noSurat: 40, telepon: 30 } as const;

const opsional = (maks: number) => z.string().trim().max(maks).optional();

export const KematianInput = z.object({
  noSurat: opsional(BATAS_KEMATIAN.noSurat),
  sebabLangsung: z.string().trim().min(3, "Isi penyebab langsung kematian").max(BATAS_KEMATIAN.sebab),
  sebabDasar: opsional(BATAS_KEMATIAN.sebab),
  kondisiLain: opsional(BATAS_KEMATIAN.sebab),
  selang: opsional(BATAS_KEMATIAN.pendek),
  jenis: z.enum(JENIS_KEMATIAN, "Pilih jenis kematian"),
  pemeriksaId: z.string().uuid("Pilih dokter yang menyatakan meninggal"),
  penerima: z.object({
    nama: z.string().trim().min(1, "Isi nama penerima jenazah").max(BATAS_KEMATIAN.pendek),
    hubungan: z.string().trim().min(1, "Isi hubungannya dengan pasien").max(BATAS_KEMATIAN.pendek),
    telepon: opsional(BATAS_KEMATIAN.telepon),
  }),
});
export type KematianInput = z.infer<typeof KematianInput>;

export type KematianDTO = Omit<KematianInput, "pemeriksaId"> & { pemeriksa: { pegawaiId: string; nama: string } };
