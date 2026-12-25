import { useMemo } from "react";
import { Inbox, PiggyBank } from "lucide-react";
import { useDaftarHalaman } from "@/hooks/useDaftarHalaman";
import { INGATAN_MENUNGGU, idKunjungan, sumberMenunggu } from "../daftarKasir";
import { DaftarPilihan } from "../pembayaran/DaftarPilihan";
import { keAdmisi } from "./admisi";
import AdmisiResultRow from "./AdmisiResultRow";

export function DaftarMenunggu({ q, onPilih }: { q: string; onPilih: (id: string) => void }) {
  const sumber = useMemo(() => sumberMenunggu(q), [q]);
  const { daftar, sesuai, galat, muat, muatLagi, menambah } = useDaftarHalaman(INGATAN_MENUNGGU, "deposit", sumber);
  const items = sesuai && daftar ? daftar.items : null;
  const adaLagi = !!daftar?.cursor;
  const jumlah = `${items?.length ?? 0}${adaLagi ? "+" : ""}`;

  return (
    <DaftarPilihan
      kepala={
        q
          ? { ikon: PiggyBank, judul: "Hasil pencarian", ket: items ? `${jumlah} pasien cocok dengan "${q}"` : `Mencari "${q}"…` }
          : { ikon: PiggyBank, judul: "Menunggu deposit", ket: items ? `${jumlah} pasien rawat inap belum ada pembayaran` : "Memuat daftar…" }
      }
      kosong={{
        ikon: Inbox,
        judul: "Tidak ada pasien yang menunggu deposit",
        ket: q
          ? "Periksa lagi nama, No. RM, atau nomor kunjungannya."
          : "Pasien muncul di sini sesudah terdaftar rawat inap dan belum membayar.",
      }}
      items={items}
      idDari={idKunjungan}
      galat={galat}
      onUlang={() => void muat()}
      lanjut={{ ada: adaLagi, menambah, onMuat: () => void muatLagi() }}
    >
      {(tagihan) => <AdmisiResultRow pasien={keAdmisi(tagihan)} onSelect={() => onPilih(tagihan.kunjunganId)} />}
    </DaftarPilihan>
  );
}
