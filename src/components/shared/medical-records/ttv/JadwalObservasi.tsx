import { Clock } from "lucide-react";
import { useSaat } from "@/hooks/useSaat";
import type { TriageLevel } from "@/lib/data";
import { jamLokal } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { JEDA_TRIASE_MENIT, menitLewat, saatBerikutnya } from "@/lib/vital/jadwal";

export function JadwalUkur({ ket, jatuhTempoAt }: { ket: string; jatuhTempoAt: Date | null }) {
  const kini = new Date(useSaat());
  const lewat = jatuhTempoAt !== null && kini >= jatuhTempoAt;
  const lewatMenit = jatuhTempoAt ? menitLewat(jatuhTempoAt, kini) : 0;
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-3 py-2 text-xs tabular-nums", lewat ? "bg-rose-50 text-rose-900" : "bg-white text-slate-700 shadow-xs")}>
      <Clock aria-hidden="true" className="size-3.5 shrink-0" />
      <span>{ket}</span>
      <span className="font-semibold">
        {!jatuhTempoAt && "Belum ada pengukuran pertama"}
        {jatuhTempoAt && !lewat && `Berikutnya jam ${jamLokal(jatuhTempoAt)}`}
        {lewat && (lewatMenit > 0 ? `Terlambat ${lewatMenit} menit, ukur sekarang` : "Waktunya diukur")}
      </span>
    </p>
  );
}

export function JadwalObservasi({ triase, terakhirAt }: { triase: TriageLevel; terakhirAt: string | null }) {
  const jeda = JEDA_TRIASE_MENIT[triase];
  return <JadwalUkur ket={`Triase ${triase}, diukur tiap ${jeda} menit.`} jatuhTempoAt={terakhirAt ? saatBerikutnya(new Date(terakhirAt), jeda) : null} />;
}
