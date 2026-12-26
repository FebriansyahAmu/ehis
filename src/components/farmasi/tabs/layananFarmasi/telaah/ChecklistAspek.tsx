import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { TelaahGroup } from "@/components/farmasi/farmasiShared";
import { BarisCentang, Kemajuan } from "../layananShared";
import { butirDinilai, type ButirTerkunci } from "./isianTelaah";

export const idButir = (prefix: string, linkId: string) => `${prefix}-${linkId}`;

export default function ChecklistAspek({
  prefix, grup, answers, terkunci, onUbah, tandaiKurang,
}: {
  prefix: string;
  grup: TelaahGroup;
  answers: Record<string, boolean>;
  terkunci: ButirTerkunci;
  onUbah: (isi: Record<string, boolean>) => void;
  tandaiKurang: boolean;
}) {
  const dinilai = butirDinilai(grup.key, terkunci);
  const n = dinilai.filter((it) => answers[it.linkId]).length;
  const lengkap = n === dinilai.length;

  return (
    <fieldset className="rounded-xl border border-slate-200 bg-white">
      <legend className="sr-only">Aspek {grup.label}</legend>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-slate-100 px-4 py-2.5">
        <p aria-hidden="true" className="flex flex-1 items-center gap-1.5 text-sm font-semibold text-slate-900">
          {lengkap && <CheckCircle2 className="size-4 text-emerald-600" />}
          {grup.label}
        </p>
        <Kemajuan n={n} total={dinilai.length} />
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="text-slate-600"
          onClick={() => onUbah(Object.fromEntries(dinilai.map((it) => [it.linkId, !lengkap])))}
        >
          {lengkap ? "Kosongkan" : "Centang semua"}
        </Button>
      </div>
      <div className="grid gap-0.5 p-2">
        {grup.items.map(({ linkId, text, prefill }) => (
          <BarisCentang
            key={linkId}
            id={idButir(prefix, linkId)}
            checked={!!answers[linkId]}
            onChange={(v) => onUbah({ [linkId]: v })}
            invalid={tandaiKurang}
            disabled={!!terkunci[linkId]}
            keterangan={terkunci[linkId]}
          >
            {text}
            {prefill && answers[linkId] && (
              <Badge className="ml-1.5 h-4 rounded bg-white px-1 align-middle text-[10px] font-medium text-slate-600 ring-1 ring-slate-200 ring-inset">
                dari resep
              </Badge>
            )}
          </BarisCentang>
        ))}
      </div>
    </fieldset>
  );
}
