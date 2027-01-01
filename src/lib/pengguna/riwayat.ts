import { z } from "zod";
import type { StatusAkun } from "@/lib/schemas/user";

export const JenisRiwayat = z.enum(["dibuat", "username", "kata_sandi", "peran", "status", "unit_kerja", "penugasan"]);
export type JenisRiwayat = z.infer<typeof JenisRiwayat>;

export interface PerubahanAkun {
  jenis: JenisRiwayat;
  sebelum: string[];
  sesudah: string[];
  alasan?: string;
}

interface IsiAkun {
  username: string;
  roles: readonly string[];
  status: StatusAkun;
}

export const selisih = (sebelum: readonly string[], sesudah: readonly string[]) => ({
  ditambah: sesudah.filter((nilai) => !sebelum.includes(nilai)),
  dilepas: sebelum.filter((nilai) => !sesudah.includes(nilai)),
});

export function samaIsi(a: readonly string[], b: readonly string[]): boolean {
  const { ditambah, dilepas } = selisih(a, b);
  return ditambah.length === 0 && dilepas.length === 0;
}

export function perubahanAkun(
  lama: IsiAkun,
  { username, roles, status, password, alasan }: Partial<IsiAkun> & { password?: string; alasan?: string },
): PerubahanAkun[] {
  const hasil: PerubahanAkun[] = [];
  if (username !== undefined && username !== lama.username) hasil.push({ jenis: "username", sebelum: [lama.username], sesudah: [username] });
  if (password !== undefined) hasil.push({ jenis: "kata_sandi", sebelum: [], sesudah: [] });
  if (roles !== undefined && !samaIsi(roles, lama.roles)) hasil.push({ jenis: "peran", sebelum: [...lama.roles], sesudah: [...roles] });
  if (status !== undefined && status !== lama.status) hasil.push({ jenis: "status", sebelum: [lama.status], sesudah: [status], alasan });
  return hasil;
}
