import { DialogCetakA4 } from "@/components/cetakan/DialogCetakA4";
import { LembarBatasTerapi, type FormulirBatasTerapi } from "./LembarBatasTerapi";

export function CetakBatasTerapi({ onTutup, ...formulir }: FormulirBatasTerapi & { onTutup: () => void }) {
  return (
    <DialogCetakA4 judul="Cetak formulir batas terapi" ket={`${formulir.pasien.nama} · ${formulir.pasien.noRM}`} aksen="emerald" onTutup={onTutup}>
      <LembarBatasTerapi {...formulir} />
    </DialogCetakA4>
  );
}
