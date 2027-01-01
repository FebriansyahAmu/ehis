import { Clock } from "lucide-react";
import { useSaat } from "@/hooks/useSaat";
import type { TriageLevel } from "@/lib/data";
import { jamLokal } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { jatuhTempo, JEDA_TRIASE_MENIT } from "@/lib/vital/jadwal";

export function JadwalObservasi({ triase, terakhirAt }: { triase: TriageLevel; terakhirAt: string | null }) {
  const kini = new Date(useSaat());
  const jeda = JEDA_TRIASE_MENIT[triase];
  const jadwal = terakhirAt ? jatuhTempo(new Date(terakhirAt), jeda, kini) : null;
  const lewat = jadwal !== null && kini >= jadwal.jatuhTempoAt;
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-3 py-2 text-xs tabular-nums", lewat ? "bg-rose-50 text-rose-900" : "bg-white text-slate-700 shadow-xs")}>
      <Clock aria-hidden="true" className="size-3.5 shrink-0" />
      <span>Triase {triase}, diukur tiap {jeda} menit.</span>
      <span className="font-semibold">
        {!jadwal && "Belum ada pengukuran pertama"}
        {jadwal && !lewat && `Berikutnya jam ${jamLokal(jadwal.jatuhTempoAt)}`}
        {jadwal && lewat && (jadwal.lewatMenit > 0 ? `Terlambat ${jadwal.lewatMenit} menit, ukur sekarang` : "Waktunya diukur")}
      </span>
    </p>
  );
}
