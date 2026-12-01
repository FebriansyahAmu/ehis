// Kontrak Zod — Update SEP kunjungan (tab Update SEP, detail kunjungan registrasi).
// PATCH /api/v1/kunjungan/:id/sep → V-Claim `SEP/2.0/update` lalu simpan ke bpjs.SEP.
// Hanya field yang BOLEH diubah lewat V-Claim update; yang lain punya pintu sendiri:
//   rujukan & diagnosa rujukan → tab Surat Rujukan (linkRujukan) · jaminan kecelakaan → tab Data
//   Kecelakaan (syncToSep) · penerbitan SEP baru → tab Ubah Penjamin. No. MR & hak kelas = turunan
//   data peserta (tak diisi petugas). `version` = optimistic concurrency (SEP.version).

import { z } from "zod";

/** Kode kelas naik V-Claim: 1 VVIP · 2 VIP · 3 Kelas 1 · 4 Kelas 2 · 5 Kelas 3 · 6 ICCU · 7 ICU · 8 Di atas Kelas 1. */
export const KLS_RAWAT_NAIK_KODE = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;
/** Pembiayaan naik kelas: 1 Pribadi · 2 Pemberi kerja · 3 Asuransi kesehatan tambahan. */
export const PEMBIAYAAN_KODE = ["1", "2", "3"] as const;

const kosongJadiNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

export const UpdateSepInput = z
  .object({
    version: z.number().int().min(0),
    naikKelas: z.boolean(),
    klsRawatNaik: z.preprocess(kosongJadiNull, z.enum(KLS_RAWAT_NAIK_KODE).nullable()).default(null),
    pembiayaan: z.preprocess(kosongJadiNull, z.enum(PEMBIAYAAN_KODE).nullable()).default(null),
    penanggungJawab: z.preprocess(kosongJadiNull, z.string().trim().max(100).nullable()).default(null),
    diagAwal: z
      .string()
      .trim()
      .regex(/^[A-Za-z]\d{2}(\.?[0-9A-Za-z]{1,4})?$/, "Kode ICD-10 tidak valid (mis. I10, S06.0)"),
    poliEksekutif: z.boolean(),
    dpjpLayan: z.preprocess(kosongJadiNull, z.string().trim().max(20).nullable()).default(null),
    noTelp: z
      .string()
      .trim()
      .regex(/^\+?\d{8,15}$/, "No. telepon 8–15 digit angka"),
    catatan: z.preprocess(kosongJadiNull, z.string().trim().max(200).nullable()).default(null),
    cob: z.boolean(),
    katarak: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (!v.naikKelas) return;
    if (!v.klsRawatNaik) ctx.addIssue({ code: "custom", path: ["klsRawatNaik"], message: "Pilih kelas tujuan naik kelas" });
    if (!v.pembiayaan) ctx.addIssue({ code: "custom", path: ["pembiayaan"], message: "Pilih pembiayaan naik kelas" });
    if (v.pembiayaan && v.pembiayaan !== "1" && !v.penanggungJawab) {
      ctx.addIssue({ code: "custom", path: ["penanggungJawab"], message: "Isi nama penanggung jawab biaya" });
    }
  });
export type UpdateSepInput = z.infer<typeof UpdateSepInput>;
