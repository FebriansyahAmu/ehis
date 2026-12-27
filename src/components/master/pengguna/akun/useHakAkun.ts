import { useSession } from "@/contexts/SessionContext";
import type { UserListItemDTO } from "@/lib/api/users";
import { halanganAkun, halanganPeranStatus, type PelakuAkun } from "@/lib/pengguna/akun";

export type AksiAkun = "akun" | "sandi" | "status" | "pegawai";

export function useHakAkun() {
  const { session, can } = useSession();
  const pelaku: PelakuAkun = { userId: session?.userId ?? "", isSuperuser: session?.isSuperuser ?? false };
  const ubahAkun = can("master.pengguna", "update");
  const ubahPegawai = can("master.pegawai", "read") && can("master.pegawai", "update");

  return {
    pelaku,
    tambahAkun: can("master.pengguna", "create"),
    tambahPegawai: can("master.pegawai", "create"),
    lihatPegawai: can("master.pegawai", "read"),
    ubahPegawai,
    halangan: (akun: UserListItemDTO) => (ubahAkun ? halanganPeranStatus(pelaku, akun) : null),
    boleh: (akun: UserListItemDTO): Record<AksiAkun, boolean> => {
      const ubah = ubahAkun && halanganAkun(pelaku, akun) === null;
      return { akun: ubah, sandi: ubah, status: ubah && halanganPeranStatus(pelaku, akun) === null, pegawai: ubahPegawai };
    },
  };
}

export type HakAkun = ReturnType<typeof useHakAkun>;
