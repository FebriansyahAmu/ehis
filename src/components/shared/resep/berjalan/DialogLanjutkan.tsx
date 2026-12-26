import { useId, useState } from "react";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { waktuSingkat } from "@/lib/time/localTime";
import { fokusIsian } from "@/lib/ui/fokusIsian";
import { galatHari, IsianHari } from "./IsianHari";
import type { ObatPasien } from "./susunBerjalan";

export function DialogLanjutkan({ obat: { item, tahapBatas }, onLanjutkan, onTutup }: {
  obat: ObatPasien;
  onLanjutkan: (hari: number) => Promise<void>;
  onTutup: () => void;
}) {
  const id = useId();
  const [hari, setHari] = useState("3");
  const [diperiksa, setDiperiksa] = useState(false);
  const galat = galatHari(hari);

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    if (galat) {
      fokusIsian(id);
      return null;
    }
    return onLanjutkan(Number(hari)).then(() => null, pesanGalat);
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => { if (!buka) onTutup(); }}
      judul={`Lanjutkan ${item.namaObat}`}
      deskripsi="Dosis dan aturan pakainya tetap. Bila dosisnya berubah, hentikan lalu buat resep baru."
      simpan="Lanjutkan obat"
      onSimpan={simpan}
    >
      <IsianHari
        id={id}
        hari={hari}
        onUbah={setHari}
        galat={diperiksa ? galat : null}
        ket={item.batas && tahapBatas !== "lewat" ? `Dihitung dari ${waktuSingkat(item.batas.sampai)}` : "Dihitung mulai sekarang"}
      />
    </DialogIsian>
  );
}
