import { useId, useState } from "react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { galatMedan } from "@/lib/api/galatMedan";
import { updateUser, type UserListItemDTO } from "@/lib/api/users";
import { galatSandi } from "@/lib/pengguna/sandi";
import { fokusMedan, kunciMedan } from "@/lib/ui/fokusMedan";
import { pesanAkun } from "../akun/akunUi";
import { IsianSandi } from "./IsianAkun";

export function DialogSandi({ akun, buka, onBuka, sendiri, onTersimpan }: {
  akun: UserListItemDTO;
  buka: boolean;
  onBuka: (buka: boolean) => void;
  sendiri: boolean;
  onTersimpan: (akun: UserListItemDTO, sandi: string) => void;
}) {
  const id = useId();
  const [sandi, setSandi] = useState("");
  const [galat, setGalat] = useState<string | undefined>();

  function simpan(): HasilSimpan {
    const pesan = galatSandi(sandi, akun.username) ?? undefined;
    setGalat(pesan);
    if (pesan) {
      fokusMedan(id, { password: pesan });
      return null;
    }
    return updateUser(akun.id, { password: sandi }).then(
      (baru) => {
        onTersimpan(baru, sandi);
        return null;
      },
      (e: unknown) => {
        setGalat(galatMedan(e).password);
        return pesanAkun(e);
      },
    );
  }

  return (
    <DialogIsian
      buka={buka}
      onBuka={onBuka}
      judul="Atur ulang kata sandi"
      deskripsi={`${akun.namaTampil} · @${akun.username}`}
      simpan="Simpan kata sandi"
      onSimpan={simpan}
    >
      <input type="text" name="username" autoComplete="username" value={akun.username} readOnly hidden />
      <div data-medan={kunciMedan(id, "password")}>
        <IsianSandi id={`${id}-sandi`} nilai={sandi} galat={galat} onUbah={setSandi} />
      </div>
      <Catatan nada="amber">
        {sendiri
          ? "Ini akun Anda sendiri. Anda juga harus masuk lagi dengan kata sandi baru di semua komputer."
          : "Kata sandi lama langsung tidak berlaku, dan pemiliknya harus masuk lagi di semua komputer."}
      </Catatan>
    </DialogIsian>
  );
}
