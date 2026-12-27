import { Users } from "lucide-react";
import { KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import type { UserListItemDTO } from "@/lib/api/users";
import { BingkaiDaftar } from "../BingkaiDaftar";
import { SaringAkun } from "./SaringAkun";
import { TabelAkun } from "./TabelAkun";
import type { DaftarAkunDimuat } from "./useDaftarAkun";
import type { AksiAkun, HakAkun } from "./useHakAkun";

export function DaftarAkun({ muatan, hak, onBuka, onAksi }: {
  muatan: DaftarAkunDimuat;
  hak: HakAkun;
  onBuka: (akun: UserListItemDTO) => void;
  onAksi: (aksi: AksiAkun, akun: UserListItemDTO) => void;
}) {
  const { q, jumlahSaringan, hapusSaringan } = muatan;
  return (
    <BingkaiDaftar
      muatan={muatan}
      sebutan="akun"
      placeholder="Nama, username, atau NIP…"
      saringan={<SaringAkun muatan={muatan} />}
      kosong={
        q || jumlahSaringan > 0 ? (
          <SaringKosong pesan="Tidak ada akun yang cocok dengan pencarian atau saringan ini." onReset={hapusSaringan} />
        ) : (
          <KosongData ikon={Users} judul="Belum ada akun" deskripsi="Akun yang dibuat akan tampil di sini." />
        )
      }
    >
      {(baris, judul) => <TabelAkun baris={baris} judul={judul} hak={hak} onBuka={onBuka} onAksi={onAksi} />}
    </BingkaiDaftar>
  );
}
