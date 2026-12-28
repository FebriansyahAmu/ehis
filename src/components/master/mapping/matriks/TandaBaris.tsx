import { BADGE, type BadgeTone } from "@/components/bpjs/shared/badge";
import { LABEL_TANDA, type TandaBaris } from "@/lib/master/matriks/tanda";
import { cn } from "@/lib/ui/utils";

const NADA: Record<TandaBaris, BadgeTone> = {
  ham: "rose",
  narkotika: "rose",
  psikotropika: "rose",
  lasa: "amber",
  implan: "amber",
  suhuDingin: "sky",
  steril: "sky",
  luarFormularium: "slate",
};

export function DeretTanda({ tanda, className }: { tanda: readonly TandaBaris[]; className?: string }) {
  if (tanda.length === 0) return null;
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {tanda.map((t) => (
        <span key={t} className={cn("rounded px-1.5 py-0.5 m-mini leading-tight font-medium whitespace-nowrap", BADGE[NADA[t]])}>
          {LABEL_TANDA[t]}
        </span>
      ))}
    </span>
  );
}
