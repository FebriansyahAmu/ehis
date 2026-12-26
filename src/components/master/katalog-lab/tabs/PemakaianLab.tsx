import { useId } from "react";
import { InputAngka } from "@/components/inventory/barang/InputAngka";
import { Medan } from "@/components/shared/Medan";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { LabTestRecord } from "@/lib/master/labTestCatalog";
import { MAKS_BATAS_TAMBAHAN } from "@/lib/schemas/master/labTest";

interface Props {
  draft: LabTestRecord;
  onPatch: (perubahan: Partial<LabTestRecord>) => void;
}

export default function PemakaianLab({ draft, onPatch }: Props) {
  const uid = useId();
  const batas = draft.batasTambahanJam ?? null;

  return (
    <section data-accent="sky" aria-label="Pemakaian" className="grid gap-4 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 ring-inset sm:grid-cols-2">
      <div className="flex items-start gap-2.5">
        <Switch id={`${uid}-poct`} checked={draft.poct ?? false} onCheckedChange={(poct) => onPatch({ poct })} />
        <div>
          <Label htmlFor={`${uid}-poct`} className="text-xs">Bisa dikerjakan di ruangan (POCT)</Label>
          <p className="mt-1 text-[11px] text-slate-600">Hasilnya bisa dicatat perawat dari tab Order Lab di rekam medis.</p>
        </div>
      </div>
      <Medan
        id={`${uid}-batas`}
        label="Batas umur sampel untuk pemeriksaan tambahan (jam)"
        ket={batas === null ? "Kosong: analis wajib menulis alasan. Isi 0 bila selalu perlu sampel baru." : batas === 0 ? "Selalu perlu sampel baru." : `Lewat ${batas} jam, sampel lama ditolak.`}
      >
        {(atribut) => (
          <InputAngka
            {...atribut}
            label="Batas umur sampel"
            value={batas === null ? "" : String(batas)}
            onChange={(isi) => onPatch({ batasTambahanJam: isi === "" ? null : Math.min(Number(isi), MAKS_BATAS_TAMBAHAN) })}
          />
        )}
      </Medan>
    </section>
  );
}
