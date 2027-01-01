import { useId, useState } from "react";
import { UserCog } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { Bagian } from "@/components/registration/pasien-baru/pasienBaruShared";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { updateUser, type UserListItemDTO } from "@/lib/api/users";
import { halanganPeranStatus, type PelakuAkun } from "@/lib/pengguna/akun";
import { peranMenurutProfesi } from "@/lib/pengguna/peran";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { UpdateUserInput } from "@/lib/schemas/user";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { toast } from "@/lib/ui/toastStore";
import { pesanAkun } from "../akun/akunUi";
import { IsianUsername } from "./IsianAkun";
import { PilihPeran } from "./PilihPeran";

export function DialogAkun({ akun, buka, onBuka, pelaku, onTersimpan }: {
  akun: UserListItemDTO;
  buka: boolean;
  onBuka: (buka: boolean) => void;
  pelaku: PelakuAkun;
  onTersimpan: (akun: UserListItemDTO) => void;
}) {
  const id = useId();
  const [username, setUsername] = useState(akun.username);
  const [roles, setRoles] = useState<string[]>(akun.roles);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(id, pesanAkun);
  const halanganPeran = halanganPeranStatus(pelaku, akun);
  const gantiUsername = username !== akun.username;
  const gantiPeran = roles.length !== akun.roles.length || roles.some((r) => !akun.roles.includes(r));

  function simpan() {
    if (!gantiUsername && !gantiPeran) return onBuka(false);
    const perubahan = { username: gantiUsername ? username : undefined, roles: gantiPeran ? roles : undefined };
    void kirim(galatIsian(UpdateUserInput.safeParse(perubahan)), async () => {
      const baru = await updateUser(akun.id, perubahan);
      toast.success("Akun diperbarui", gantiPeran ? "Hak aksesnya langsung berlaku. Menunya ikut berubah setelah halaman dimuat ulang" : baru.namaTampil);
      onTersimpan(baru);
      onBuka(false);
    });
  }

  return (
    <KerangkaDialog
      buka={buka}
      onBuka={onBuka}
      ikon={UserCog}
      judul="Ubah akun dan peran"
      deskripsi={akun.namaTampil}
      simpan="Simpan"
      memproses={memproses}
      galat={pesan}
      belumDisimpan={[...(gantiUsername ? ["Username"] : []), ...(gantiPeran ? ["Peran"] : [])]}
      onSimpan={simpan}
    >
      <div className="flex flex-col gap-3">
        <Bagian judul="Untuk masuk">
          <div data-medan={kunciMedan(id, "username")}>
            <IsianUsername
              id={`${id}-username`}
              nilai={username}
              galat={galat.username}
              onUbah={(baru) => {
                setUsername(baru);
                lupakanGalat({ username: baru });
              }}
            />
          </div>
        </Bagian>
        {halanganPeran ? (
          <Catatan className="bg-white">{halanganPeran}</Catatan>
        ) : (
          <PilihPeran
            id={id}
            nilai={roles}
            onUbah={(baru) => {
              setRoles(baru);
              lupakanGalat({ roles: baru });
            }}
            bolehAdmin={pelaku.isSuperuser}
            unitKerja={akun.unitKerja}
            jenisRuangan={akun.jenisRuangan}
            saran={peranMenurutProfesi(akun.profesi, akun.spesialistik)}
            galat={galat.roles}
          />
        )}
      </div>
    </KerangkaDialog>
  );
}
