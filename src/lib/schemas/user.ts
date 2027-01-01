import { z } from "zod";
import { SANDI_MAKS, SANDI_MIN } from "@/lib/pengguna/sandi";

const PERAN_MAKS = 20;
export const ALASAN_STATUS_MAKS = 200;

export const StatusAkun = z.enum(["Active", "Suspended", "Locked"], "Pilih status akunnya");
export type StatusAkun = z.infer<typeof StatusAkun>;

const Username = z
  .string("Isi username")
  .trim()
  .min(3, "Username paling sedikit 3 karakter")
  .max(60, "Username paling banyak 60 karakter")
  .regex(/^[a-z0-9.]+$/, "Pakai huruf kecil, angka, dan titik");
const Sandi = z.string("Isi kata sandi").min(SANDI_MIN, `Kata sandi paling sedikit ${SANDI_MIN} karakter`).max(SANDI_MAKS, `Kata sandi paling banyak ${SANDI_MAKS} karakter`);
const DaftarPeran = z.array(z.string().trim().min(1).max(40)).min(1, "Pilih paling sedikit satu peran").max(PERAN_MAKS);

export const CreateUserInput = z.object({
  pegawaiId: z.uuid("Pegawai tidak dikenal"),
  username: Username,
  password: Sandi,
  roles: DaftarPeran,
});
export type CreateUserInput = z.infer<typeof CreateUserInput>;

export const UpdateUserInput = z
  .object({
    username: Username.optional(),
    password: Sandi.optional(),
    roles: DaftarPeran.optional(),
    status: StatusAkun.optional(),
    alasan: z.string().trim().min(5, "Alasan paling sedikit 5 huruf").max(ALASAN_STATUS_MAKS).optional(),
  })
  .refine(({ username, password, roles, status }) => [username, password, roles, status].some((nilai) => nilai !== undefined), {
    message: "Tidak ada yang diubah",
  })
  .refine(({ status, alasan }) => status === undefined || status === "Active" || alasan !== undefined, {
    path: ["alasan"],
    message: "Isi alasannya",
  });
export type UpdateUserInput = z.infer<typeof UpdateUserInput>;

export const UserIdParam = z.object({ id: z.uuid("Akun tidak dikenal") });

export const ListUsersQuery = z.object({
  q: z.string().trim().min(1).max(120).optional(),
  status: StatusAkun.optional(),
  peran: z.string().trim().min(1).max(40).optional(),
  unit: z.string().trim().min(1).max(60).optional(),
  cursor: z.uuid("Halaman tidak dikenal").optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListUsersQuery = z.infer<typeof ListUsersQuery>;

export interface UserListItemDTO {
  id: string;
  username: string;
  pegawaiId: string;
  namaTampil: string;
  email: string | null;
  nip: string;
  profesi: string | null;
  spesialistik: string | null;
  unitKerja: string | null;
  jenisRuangan: string[];
  roles: string[];
  status: StatusAkun;
  terkunciSampai: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface RingkasanAkunDTO {
  status: Record<StatusAkun, number>;
  administrator: number;
  belumBerakun: number;
}
