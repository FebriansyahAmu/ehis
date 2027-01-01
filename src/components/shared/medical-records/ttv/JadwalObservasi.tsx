import { Clock } from "lucide-react";
import { useSaat } from "@/hooks/useSaat";
import type { TriageLevel } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import { JEDA_TRIASE_MENIT, saatBerikutnya } from "@/lib/vital/jadwal";
import { bacaJadwal } from "./bacaJadwal";

export function JadwalObservasi({ triase, terakhirAt }: { triase: TriageLevel; terakhirAt: string | null }) {
  const kini = new Date(useSaat());
  const jeda = JEDA_TRIASE_MENIT[triase];
  const { lewat, teks } = bacaJadwal(terakhirAt ? saatBerikutnya(new Date(terakhirAt), jeda) : null, kini);
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-3 py-2 text-xs tabular-nums", lewat ? "bg-rose-50 text-rose-900" : "bg-white text-slate-700 shadow-xs")}>
      <Clock aria-hidden="true" className="size-3.5 shrink-0" />
      <span>Triase {triase}, diukur tiap {jeda} menit.</span>
      <span className="font-semibold">{teks}</span>
    </p>
  );
}
