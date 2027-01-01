import { TriangleAlert } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { artiStatus, type StatusResusitasi } from "@/lib/batas-terapi/status";
import type { RingkasResusitasiDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import { cn } from "@/lib/ui/utils";
import { catatanLama, tampilanStatus } from "./tampilanStatus";

export function LencanaResusitasi({ status, className }: { status: StatusResusitasi | null; className?: string }) {
  const { ikon: Ikon, nada } = tampilanStatus(status);
  return (
    <BadgeNada tone={nada} className={cn("max-w-full text-left whitespace-normal", className)}>
      <Ikon aria-hidden="true" className="shrink-0" /> {artiStatus(status).label}
    </BadgeNada>
  );
}

export function KetResusitasi({ resusitasi }: { resusitasi: RingkasResusitasiDTO }) {
  const { status, tinjau, terapi } = resusitasi;
  const peringatan = catatanLama(resusitasi) ?? (tinjau && "Perlu ditinjau ulang");
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="flex flex-wrap items-center gap-1">
        <LencanaResusitasi status={status} />
        {peringatan && <BadgeNada tone="amber" className="max-w-full text-left whitespace-normal"><TriangleAlert aria-hidden="true" className="shrink-0" /> {peringatan}</BadgeNada>}
      </span>
      {status === null && <span className="text-[11px] text-slate-600">{artiStatus(null).arti}</span>}
      {terapi.length > 0 && <span className="text-[11px] text-slate-700">Terapi dibatasi: {terapi.join(", ")}</span>}
    </span>
  );
}
