import { useId } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";

export const RADIO_BAHAYA = "text-rose-600 data-[state=checked]:border-rose-600 [&_svg]:fill-rose-600";
const MAKS_CATATAN = 150;

export interface Alasan {
  pilihan: string;
  catatan: string;
}

export const teksAlasan = ({ pilihan, catatan }: Alasan): string =>
  [pilihan, catatan.trim()].filter(Boolean).join(": ");

interface Props {
  daftar: readonly string[];
  nilai: Alasan;
  onUbah: (nilai: Alasan) => void;
  contoh: string;
  tercatatDi: string;
  catatanWajib?: boolean;
}

export function PilihAlasan({ daftar, nilai, onUbah, contoh, tercatatDi, catatanWajib = false }: Props) {
  const id = useId();
  return (
    <>
      <fieldset>
        <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">Alasan</legend>
        <RadioGroup value={nilai.pilihan} onValueChange={(pilihan) => onUbah({ ...nilai, pilihan })} className="gap-1">
          {daftar.map((teks, i) => (
            <Label
              key={teks}
              htmlFor={`${id}-${i}`}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-normal hover:bg-slate-50"
            >
              <RadioGroupItem id={`${id}-${i}`} value={teks} className={RADIO_BAHAYA} />
              {teks}
            </Label>
          ))}
        </RadioGroup>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-catatan`} className="text-[11px] font-medium text-muted-foreground">
          Catatan <span className="font-normal">({catatanWajib ? "wajib diisi" : "opsional"})</span>
        </Label>
        <Textarea
          id={`${id}-catatan`}
          value={nilai.catatan}
          onChange={(e) => onUbah({ ...nilai, catatan: e.target.value })}
          rows={2}
          maxLength={MAKS_CATATAN}
          aria-required={catatanWajib}
          placeholder={contoh}
          aria-describedby={`${id}-bantu`}
          className="min-h-16 resize-none rounded-xl border-0 bg-slate-100 text-xs shadow-none focus-visible:bg-white focus-visible:ring-ring/40 md:text-xs"
        />
        <p id={`${id}-bantu`} className="text-[11px] text-muted-foreground tabular-nums">
          {tercatatDi} · {nilai.catatan.length}/{MAKS_CATATAN}
        </p>
      </div>
    </>
  );
}
