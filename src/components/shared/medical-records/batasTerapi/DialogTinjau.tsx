import { useId, useState } from "react";
import { DialogIsian } from "@/components/shared/DialogIsian";
import { Medan } from "@/components/shared/Medan";
import { Textarea } from "@/components/ui/textarea";
import { pesanKirim } from "@/lib/draf/kirimPasti";
import { MAKS_URAIAN } from "@/lib/schemas/batasTerapi/batasTerapi";

export function DialogTinjau({ status, onKirim, onTutup }: { status: string; onKirim: (catatan: string) => Promise<void>; onTutup: () => void }) {
  const id = useId();
  const [catatan, setCatatan] = useState("");
  return (
    <DialogIsian
      buka
      onBuka={(buka) => !buka && onTutup()}
      judul={`${status} tetap berlaku?`}
      deskripsi="Tercatat sebagai hasil tinjauan Anda di ruangan ini. Dasar, terapi yang dibatasi, dan persetujuannya tidak berubah."
      simpan="Tetap berlaku"
      onSimpan={() => onKirim(catatan.trim()).then(() => null, pesanKirim)}
    >
      <Medan id={id} label="Catatan tinjauan (opsional)">
        {(atribut) => (
          <Textarea {...atribut} rows={2} maxLength={MAKS_URAIAN} value={catatan} onChange={(e) => setCatatan(e.target.value)} className="min-h-16 md:text-xs" />
        )}
      </Medan>
    </DialogIsian>
  );
}
