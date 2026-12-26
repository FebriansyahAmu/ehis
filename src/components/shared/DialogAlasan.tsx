import { useId, useState } from "react";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { Textarea } from "@/components/ui/textarea";

interface Props {
  judul: string;
  deskripsi: string;
  simpan: string;
  maks: number;
  onKirim: (alasan: string) => Promise<void>;
  onTutup: () => void;
}

export function DialogAlasan({ judul, deskripsi, simpan, maks, onKirim, onTutup }: Props) {
  const id = useId();
  const [alasan, setAlasan] = useState("");
  const [kosong, setKosong] = useState(false);

  function kirim(): HasilSimpan {
    const isi = alasan.trim();
    if (!isi) {
      setKosong(true);
      document.getElementById(id)?.focus();
      return null;
    }
    return onKirim(isi).then(() => null, pesanGalat);
  }

  return (
    <DialogIsian buka onBuka={(buka) => !buka && onTutup()} judul={judul} deskripsi={deskripsi} simpan={simpan} onSimpan={kirim}>
      <Medan id={id} label="Alasan" galat={kosong ? "Isi alasannya" : null}>
        {(atribut) => (
          <Textarea
            {...atribut}
            rows={2}
            maxLength={maks}
            value={alasan}
            onChange={(e) => {
              setAlasan(e.target.value);
              setKosong(false);
            }}
            className="text-xs md:text-xs"
          />
        )}
      </Medan>
    </DialogIsian>
  );
}
