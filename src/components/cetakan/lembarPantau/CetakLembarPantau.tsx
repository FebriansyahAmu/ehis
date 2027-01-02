import { DialogCetakA4 } from "@/components/cetakan/DialogCetakA4";
import type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";
import { tanggalKalender } from "@/lib/time/localTime";
import type { PasienLembar } from "./KerangkaLembar";
import { LembarKosong } from "./LembarKosong";
import { LembarTerisi } from "./LembarTerisi";

export type JenisCetakLembar = "terisi" | "kosong";

interface Props {
  jenis: JenisCetakLembar;
  pasien: PasienLembar;
  lembar: LembarPantauDTO;
  dicetakAt: string;
  onTutup: () => void;
}

export function CetakLembarPantau({ jenis, pasien, lembar, dicetakAt, onTutup }: Props) {
  const kosong = jenis === "kosong";
  return (
    <DialogCetakA4
      kertas="mendatar"
      aksen="emerald"
      judul={kosong ? "Cetak lembar kosong" : "Cetak lembar pantau"}
      ket={[pasien.nama, pasien.noRM, !kosong && tanggalKalender(lembar.tanggal)].filter(Boolean).join(" · ")}
      onTutup={onTutup}
    >
      {kosong ? <LembarKosong pasien={pasien} lembar={lembar} /> : <LembarTerisi pasien={pasien} lembar={lembar} dicetakAt={dicetakAt} />}
    </DialogCetakA4>
  );
}
