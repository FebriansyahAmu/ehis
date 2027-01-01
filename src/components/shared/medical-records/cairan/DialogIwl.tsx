import { useId, useState } from "react";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { InputAngka } from "@/components/inventory/barang/InputAngka";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import type { IwlHari } from "@/lib/cairan/balans";
import { BATAS_CAIRAN } from "@/lib/schemas/intakeOutput/intakeOutput";
import { mL, tulisIwl } from "./katalogCairan";

interface Props {
  iwl: IwlHari;
  onSimpan: (volume: number | null) => Promise<unknown>;
  onTutup: () => void;
}

export function DialogIwl({ iwl, onSimpan, onTutup }: Props) {
  const uid = useId();
  const [volume, setVolume] = useState(String(iwl.harian ?? ""));
  const [galat, setGalat] = useState<string | null>(null);

  const kirim = (nilai: number | null) => onSimpan(nilai).then(() => null, pesanGalat);

  function simpan(): HasilSimpan {
    const nilai = volume === "" ? NaN : Number(volume);
    if (!(nilai >= 0 && nilai <= BATAS_CAIRAN.iwl)) {
      setGalat(`Isi 0 sampai ${mL(BATAS_CAIRAN.iwl)}`);
      document.getElementById(`${uid}-iwl`)?.focus();
      return null;
    }
    return kirim(nilai);
  }

  async function kembaliOtomatis() {
    const pesan = await kirim(null);
    if (pesan) setGalat(pesan);
    else onTutup();
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => !buka && onTutup()}
      judul="IWL hari ini"
      deskripsi={`Hitungan otomatis: ${tulisIwl(iwl.hitungan)} per 24 jam. Angka yang Anda isi dipakai di hari ini dan di riwayat.`}
      simpan="Simpan"
      onSimpan={simpan}
      tombolLain={iwl.manual && <Button type="button" variant="outline" size="xs" onClick={() => void kembaliOtomatis()}>Pakai hitungan otomatis</Button>}
    >
      <Medan id={`${uid}-iwl`} label="IWL per 24 jam (mL)" galat={galat}>
        {(atribut) => (
          <InputAngka
            {...atribut}
            label="IWL"
            value={volume}
            onChange={(baru) => {
              setVolume(baru);
              setGalat(null);
            }}
          />
        )}
      </Medan>
    </DialogIsian>
  );
}
