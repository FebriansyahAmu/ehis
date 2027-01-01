import { useId, useState } from "react";
import { InputAngka } from "@/components/inventory/barang/InputAngka";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { Textarea } from "@/components/ui/textarea";
import { BATAS_CAIRAN, IOTargetInput, type IOTargetDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import { mL } from "./katalogCairan";

const angka = (teks: string): number | null => (teks === "" || teks === "-" ? null : Number(teks));
const teks = (nilai: number | null | undefined): string => (nilai == null ? "" : String(nilai));

interface Props {
  target: IOTargetDTO | null;
  onSimpan: (target: IOTargetInput) => Promise<unknown>;
  onTutup: () => void;
}

export function DialogTarget({ target, onSimpan, onTutup }: Props) {
  const uid = useId();
  const [batas, setBatas] = useState(teks(target?.restriksiIntake));
  const [balans, setBalans] = useState(teks(target?.targetBalance));
  const [catatan, setCatatan] = useState(target?.catatan ?? "");
  const [diperiksa, setDiperiksa] = useState(false);
  const hasil = IOTargetInput.safeParse({ restriksiIntake: angka(batas), targetBalance: angka(balans), catatan });
  const salah = (medan: string) =>
    diperiksa && hasil.error?.issues.some((i) => i.path[0] === medan) ? `Isi angka sampai ${mL(BATAS_CAIRAN.volume)}` : null;

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    return hasil.success ? onSimpan(hasil.data).then(() => null, pesanGalat) : null;
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => !buka && onTutup()}
      judul="Batas dan target cairan"
      deskripsi="Berlaku untuk 24 jam dan tercatat atas nama Anda. Kosongkan yang tidak dibatasi."
      simpan="Simpan"
      onSimpan={simpan}
    >
      <Medan id={`${uid}-batas`} label="Batas cairan masuk (mL)" galat={salah("restriksiIntake")}>
        {(atribut) => <InputAngka {...atribut} label="batas cairan masuk" value={batas} onChange={setBatas} />}
      </Medan>
      <Medan id={`${uid}-balans`} label="Target balans (mL)" galat={salah("targetBalance")} ket="Tulis minus untuk target kekurangan, misalnya -500">
        {(atribut) => <InputAngka {...atribut} label="target balans" bolehNegatif value={balans} onChange={setBalans} />}
      </Medan>
      <Medan id={`${uid}-catatan`} label="Catatan (opsional)">
        {(atribut) => <Textarea {...atribut} rows={2} maxLength={BATAS_CAIRAN.teks} value={catatan} onChange={(e) => setCatatan(e.target.value)} className="min-h-16 text-xs" />}
      </Medan>
    </DialogIsian>
  );
}
