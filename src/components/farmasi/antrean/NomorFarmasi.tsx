import { Ticket } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { belumAmbilNomor } from "@/lib/antrean/farmasi/antreanFarmasi";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { cn } from "@/lib/ui/utils";
import { berjalan, type ResepItem } from "../landing/farmasiLanding";
import type { NomorResep } from "./useNomorResep";

const LENCANA = "h-5 gap-1 rounded-md px-1.5 text-[10px] font-semibold whitespace-nowrap ring-1 ring-inset";

export const antreanResep = (
  { kunjunganId }: ResepItem,
  perKunjungan: NomorResep["perKunjungan"] | undefined,
): AntreanDTO | undefined => (kunjunganId ? perKunjungan?.get(kunjunganId) : undefined);

export const resepTanpaNomor = (it: ResepItem, antrean: AntreanDTO | undefined): boolean =>
  berjalan(it) && antrean !== undefined && belumAmbilNomor(antrean);

export function NomorFarmasi({ it, nomor }: { it: ResepItem; nomor: NomorResep }) {
  const antrean = antreanResep(it, nomor.perKunjungan);
  if (!antrean) return null;
  if (antrean.nomorFarmasi) {
    return (
      <Badge className={cn(LENCANA, "bg-emerald-50 text-emerald-800 ring-emerald-200 tabular-nums")}>
        <Ticket aria-hidden="true" />
        <span className="sr-only">Nomor farmasi </span>
        {antrean.nomorFarmasi}
      </Badge>
    );
  }
  if (!resepTanpaNomor(it, antrean)) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Badge className={cn(LENCANA, "bg-amber-50 text-amber-800 ring-amber-200")}>
        <Ticket aria-hidden="true" />
        Belum ambil nomor
      </Badge>
      {nomor.bolehBeri && (
        <Button
          variant="outline"
          size="xs"
          disabled={nomor.sibuk !== null}
          onClick={() => nomor.onBeri(antrean)}
          className={cn(SENTUH, "relative z-10 bg-white")}
        >
          {nomor.sibuk === antrean.id && <Spinner className="size-3" />}
          Beri nomor
          <span className="sr-only"> farmasi untuk {it.namaPasien}</span>
        </Button>
      )}
    </span>
  );
}
