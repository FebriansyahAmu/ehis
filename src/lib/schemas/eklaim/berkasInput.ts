// Skema Zod input BFF catatan (C-A23) & berkas klaim (C-A26). DTO keluaran di ./catatan.ts & ./berkas.ts.

import { z } from "zod";
import { BATAS_KETERANGAN_BERKAS, JENIS_TARIK, JENIS_UNGGAH } from "./berkas";
import { BATAS_ISI_CATATAN, TOPIK_CATATAN } from "./catatan";

const Uuid = z.string().uuid("ID tidak valid");

const Isi = z
  .string()
  .trim()
  .min(1, "Isi tidak boleh kosong")
  .max(BATAS_ISI_CATATAN, `Isi maksimal ${BATAS_ISI_CATATAN} karakter`);

export const CatatanParams = z.object({ id: Uuid, catatanId: Uuid });

export const TambahCatatanSchema = z.object({
  jenis: z.enum(["catatan", "komentar"]),
  topik: z.enum(TOPIK_CATATAN).default("umum"),
  isi: Isi,
});

/** Satu perubahan per permintaan: isi (penulis), sematkan (catatan), atau status (komentar). */
export const UbahCatatanSchema = z.union([
  z.object({ isi: Isi }).strict(),
  z.object({ disematkan: z.boolean() }).strict(),
  z.object({ status: z.enum(["terbuka", "selesai"]) }).strict(),
]);

export const BalasKomentarSchema = z.object({ isi: Isi });

export const BerkasParams = z.object({ id: Uuid, berkasId: Uuid });

export const TarikBerkasSchema = z.object({ jenis: z.enum(JENIS_TARIK) });

const Keterangan = z
  .string()
  .trim()
  .max(BATAS_KETERANGAN_BERKAS, `Keterangan maksimal ${BATAS_KETERANGAN_BERKAS} karakter`)
  .transform((v) => (v.length ? v : null));

export const UbahBerkasSchema = z
  .object({ keterangan: Keterangan.nullable().optional(), jenis: z.enum(JENIS_UNGGAH).optional() })
  .refine((v) => v.keterangan !== undefined || v.jenis !== undefined, "Tidak ada perubahan");

/** Isian form unggah (multipart, selain berkasnya). */
export const UnggahBerkasSchema = z.object({
  jenis: z.enum(JENIS_UNGGAH, { message: "Pilih jenis berkas" }),
  keterangan: z.string().trim().max(BATAS_KETERANGAN_BERKAS, `Keterangan maksimal ${BATAS_KETERANGAN_BERKAS} karakter`).optional(),
});
