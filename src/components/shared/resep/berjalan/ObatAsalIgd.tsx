import { useCallback, useId, useMemo } from "react";
import { Check, Copy, CopyPlus } from "lucide-react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMuat } from "@/hooks/useMuat";
import { listObatAsalIgd, type ResepOrderDTO } from "@/lib/api/resep/resep";
import { cn } from "@/lib/ui/utils";
import { kunciObat, obatDiresepkan, salinanOrder, type BarisResep } from "../isianResep";

interface Props {
  kunjunganId: string;
  resep: readonly ResepOrderDTO[];
  disalin: ReadonlySet<string>;
  onSalin: (baris: BarisResep[]) => void;
}

const aturan = ({ dosisSekali, dosis, signa, rute }: BarisResep): string => [dosisSekali || dosis, signa, rute].filter(Boolean).join(" · ");

export function ObatAsalIgd({ kunjunganId, resep, disalin, onSalin }: Props) {
  const idJudul = useId();
  const { data, galat, muat } = useMuat(useCallback((signal: AbortSignal) => listObatAsalIgd(kunjunganId, signal), [kunjunganId]));
  const obat = useMemo(() => {
    const diresepkan = obatDiresepkan(resep);
    return (data ?? []).flatMap(salinanOrder).filter((b) => !diresepkan.has(kunciObat(b)));
  }, [data, resep]);
  const sudah = ({ asalId }: BarisResep): boolean => !!asalId && disalin.has(asalId);
  const sisa = obat.filter((b) => !sudah(b));

  if (galat) return <GalatMuatan sebutan="Obat dari IGD" adaData={!!data} galat={galat} onUlang={() => void muat()} />;
  if (obat.length === 0) return null;
  return (
    <section data-accent="emerald" aria-labelledby={idJudul} className="rounded-xl bg-white ring-1 ring-amber-200">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-t-xl bg-amber-50 px-4 py-3">
        <div className="min-w-0 flex-1 basis-56">
          <h3 id={idJudul} className="text-xs font-semibold text-amber-950">Obat dari IGD yang masih berjalan <span className="font-normal tabular-nums">({obat.length})</span></h3>
          <p className="text-[11px]/relaxed text-amber-900">Belum diresepkan di rawat inap, jadi belum diminta di MAR. Salin yang dilanjutkan, periksa dosisnya, lalu kirim.</p>
        </div>
        {sisa.length > 1 && (
          <Button type="button" variant="outline" size="xs" onClick={() => onSalin(sisa)} className={cn(SENTUH, "bg-white")}><CopyPlus aria-hidden="true" /> Salin semua</Button>
        )}
      </header>
      <ul className="divide-y divide-slate-100">
        {obat.map((b) => (
          <li key={b.id} className="flex items-center gap-3 px-4 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium wrap-anywhere text-slate-900">
                {b.namaObat}
                {b.isHAM && <Badge className="ml-1.5 h-4 rounded bg-rose-600 px-1 text-[10px] font-semibold text-white">HAM</Badge>}
              </p>
              <p className="text-[11px] text-slate-600">{aturan(b)}</p>
            </div>
            {sudah(b)
              ? <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-emerald-800"><Check aria-hidden="true" className="size-3.5" /> Sudah disalin</span>
              : <Button type="button" variant="outline" size="xs" onClick={() => onSalin([b])} className={cn(SENTUH, "bg-white")}><Copy aria-hidden="true" /> Salin<span className="sr-only"> {b.namaObat}</span></Button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
