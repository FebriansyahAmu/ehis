// Zod input + DTO — Inventory Rekanan (Vendor/PBF/Distributor). DTO = FE `Vendor` (+ ringkasan
// penerimaan di daftar). Kode auto `VND-<NNN>` (global) di Service. Enum FE-facing (jenis/status) =
// native enum DB. Tanpa .transform (zod v4: transform membuat kunci wajib di tipe keluaran yang
// dipakai klien) — normalisasi ""/null → null dilakukan Service.

import { z } from "zod";
import type { Vendor } from "@/lib/inventory/inventoryMock";

export const VendorJenisEnum = z.enum(["PBF", "Distributor", "Manufaktur"]);
export const VendorStatusEnum = z.enum(["Aktif", "Non_Aktif"]);

const TELP = /^[0-9+()\-.\s]+$/;
const nama = z.string().trim().min(1, "Nama rekanan wajib diisi").max(200, "Nama rekanan maksimal 200 karakter");
const kontakNama = z.string().trim().min(1, "Nama kontak wajib diisi").max(120, "Nama kontak maksimal 120 karakter");
const telp = z
  .string()
  .trim()
  .min(6, "Nomor telepon terlalu pendek")
  .max(40, "Nomor telepon maksimal 40 karakter")
  .regex(TELP, "Nomor telepon hanya boleh berisi angka, spasi, +, -, dan ( )");
/** Opsional & bisa DIKOSONGKAN: "" / null = hapus nilai. */
const izinPbf = z.string().trim().max(80, "No. izin maksimal 80 karakter").nullable().optional();
const email = z
  .union([z.literal(""), z.string().trim().max(120, "Email maksimal 120 karakter").email("Format email tidak valid")])
  .nullable()
  .optional();
const alamat = z.string().trim().max(300, "Alamat maksimal 300 karakter").optional();
const leadTimeHari = z.number().int().min(0).max(365, "Waktu kirim maksimal 365 hari").optional();

// ── Create (POST /inventory/vendors) ──
export const CreateVendorInput = z.object({
  nama,
  jenis: VendorJenisEnum,
  izinPbf,
  kontakNama,
  telp,
  email,
  alamat,
  leadTimeHari,
  status: VendorStatusEnum.optional(),
});
export type CreateVendorInput = z.infer<typeof CreateVendorInput>;

// ── Update (PATCH /inventory/vendors/:id) — parsial ──
export const UpdateVendorInput = z.object({
  nama: nama.optional(),
  jenis: VendorJenisEnum.optional(),
  izinPbf,
  kontakNama: kontakNama.optional(),
  telp: telp.optional(),
  email,
  alamat,
  leadTimeHari,
  status: VendorStatusEnum.optional(),
});
export type UpdateVendorInput = z.infer<typeof UpdateVendorInput>;

// ── Query list (GET /inventory/vendors) ──
export const VendorQuery = z.object({
  q: z.string().trim().optional(),
  jenis: VendorJenisEnum.optional(),
  status: z.enum(["Semua", "Aktif", "Non_Aktif"]).optional(),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(300).optional(),
});
export type VendorQuery = z.infer<typeof VendorQuery>;

export const IdParam = z.object({ id: z.string().uuid("ID tidak valid") });
export type IdParam = z.infer<typeof IdParam>;

// ── DTO (response) = FE Vendor + ringkasan penerimaan (hanya di daftar) ──
export interface VendorDTO extends Vendor {
  /** Penerimaan TERPOSTING dari rekanan ini: jumlah + tanggal terakhir ("YYYY-MM-DD"). */
  penerimaan?: { diposting: number; terakhir: string | null };
}
