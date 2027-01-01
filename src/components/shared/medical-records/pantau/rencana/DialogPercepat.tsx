import { useId, useState } from "react";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { Medan } from "@/components/shared/Medan";
import { Textarea } from "@/components/ui/textarea";
import { pesanKirim } from "@/lib/draf/kirimPasti";
import { jedaLebihSering, tulisJeda } from "@/lib/intensif/rencana/jeda";
import { MAKS_CATATAN_RENCANA } from "@/lib/schemas/intensif/rencanaPantau";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { fokusMedan, kunciMedan } from "@/lib/ui/fokusMedan";
import { PilihanChip } from "../../ttv/PilihanChip";
import type { SimpanRencana } from "./useSimpanRencana";

interface Props {
  jedaKiniMenit: number;
  menggantikan: string | null;
  onSimpan: SimpanRencana;
  onTersimpan: () => void;
  onTutup: () => void;
}

export function DialogPercepat({ jedaKiniMenit, menggantikan, onSimpan, onTersimpan, onTutup }: Props) {
  const id = useId();
  const pilihan = jedaLebihSering(jedaKiniMenit);
  const [jeda, setJeda] = useState("");
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<GalatIsian>({});
  const jedaMenit = pilihan.find((menit) => String(menit) === jeda);

  function simpan(): HasilSimpan {
    const isi = alasan.trim();
    if (!jedaMenit || !isi) {
      const salah = { ...(!jedaMenit && { jedaMenit: "Pilih jedanya" }), ...(!isi && { alasan: "Tulis alasannya" }) };
      setGalat(salah);
      fokusMedan(id, salah);
      return null;
    }
    return onSimpan({ aksi: "Percepat", menggantikan, jedaMenit, alasan: isi }).then(() => {
      onTersimpan();
      return null;
    }, pesanKirim);
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => !buka && onTutup()}
      judul="Ukur lebih sering"
      deskripsi={`Sekarang tiap ${tulisJeda(jedaKiniMenit)}. Berlaku sampai dikembalikan, atau dokter menetapkan rencana baru.`}
      simpan="Simpan"
      onSimpan={simpan}
    >
      <PilihanChip
        id={kunciMedan(id, "jedaMenit")}
        judul="Tanda vital diukur tiap"
        opsi={pilihan.map((menit) => ({ nilai: String(menit), label: tulisJeda(menit) }))}
        nilai={jeda}
        onUbah={(nilai) => {
          setJeda(nilai);
          setGalat(({ alasan: salah }) => ({ alasan: salah }));
        }}
        galat={galat.jedaMenit}
      />
      <div data-medan={kunciMedan(id, "alasan")}>
        <Medan id={`${id}-isi-alasan`} label="Alasan" galat={galat.alasan}>
          {(atribut) => (
            <Textarea
              {...atribut}
              rows={2}
              maxLength={MAKS_CATATAN_RENCANA}
              value={alasan}
              onChange={(e) => {
                setAlasan(e.target.value);
                setGalat(({ jedaMenit: salah }) => ({ jedaMenit: salah }));
              }}
              className="text-xs md:text-xs"
            />
          )}
        </Medan>
      </div>
    </DialogIsian>
  );
}
