"use client";

// Satu baris sasaran (goal) per PPA: penanggung jawab · sasaran + indikator · batas waktu
// (jatuh tempo dihitung) · capaian · menu aksi. Intervensi SIKI bisa dibuka per baris.

import { useState } from "react";
import { ChevronRight, Clock, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/ui/utils";
import { fmtTglJam } from "../../riLandingShared";
import { SENTUH } from "../../riUi";
import { LencanaStatus } from "./carePlanUi";
import {
  GOAL_STATUS_CFG, GOAL_STATUS_OPTS, KATEGORI_INTERVENSI, jatuhTempo, parseIntervensi, ppaDef,
  type CarePlanGoalDTO, type GoalStatusDTO,
} from "./carePlanShared";

const TEMPO_CLS = {
  lewat:    "bg-red-50 text-red-800",
  segera:   "bg-amber-50 text-amber-800",
  berjalan: "text-slate-600",
} as const;

export default function SasaranRow({
  goal, now, bisaUbah, onCapaian, onUbah, onHapus,
}: {
  goal: CarePlanGoalDTO;
  now: number;
  bisaUbah: boolean;
  onCapaian: (s: GoalStatusDTO) => void;
  onUbah: () => void;
  onHapus: () => void;
}) {
  const [buka, setBuka] = useState(false);
  const ppa = ppaDef(goal.ppa);
  const st = GOAL_STATUS_CFG[goal.status];
  const tempo = jatuhTempo(goal, now);
  const intervensi = goal.intervensi.map(parseIntervensi);
  const kelompok = [...KATEGORI_INTERVENSI, "Lainnya" as const]
    .map((k) => ({ k, items: intervensi.filter((i) => i.kategori === k) }))
    .filter((g) => g.items.length > 0);

  return (
    <li className="grid gap-x-3 gap-y-1.5 py-2.5 @2xl:grid-cols-[6.5rem_minmax(0,1fr)_auto]">
      <span className="inline-flex items-center gap-1.5 self-start text-[11px] font-medium text-slate-700">
        <span aria-hidden="true" className={cn("size-1.5 rounded-full", ppa.dot)} />
        {ppa.label}
      </span>

      <div className="min-w-0">
        <p className={cn("text-[13px] leading-snug text-slate-900", goal.status === "Tercapai" && "text-slate-600")}>
          {goal.target}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
          {goal.indikator && <span>Indikator: {goal.indikator}</span>}
          {goal.targetWaktu && (
            <span
              className={cn("inline-flex items-center gap-1 rounded px-1 tabular-nums", tempo ? TEMPO_CLS[tempo.keadaan] : "text-slate-500")}
              title={tempo ? `Jatuh tempo ${fmtTglJam(new Date(tempo.at).toISOString())}` : undefined}
            >
              <Clock aria-hidden="true" className="size-3" />
              {goal.targetWaktu}
              {tempo?.keadaan === "lewat" && " · lewat batas"}
              {tempo?.keadaan === "segera" && ` · s.d. ${fmtTglJam(new Date(tempo.at).toISOString())}`}
            </span>
          )}
          {intervensi.length > 0 && (
            <button
              type="button"
              aria-expanded={buka}
              onClick={() => setBuka((b) => !b)}
              className={cn(SENTUH, "inline-flex items-center gap-0.5 rounded text-[11px] font-medium text-emerald-800 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-emerald-500/60")}
            >
              <ChevronRight aria-hidden="true" className={cn("size-3 transition-transform motion-reduce:transition-none", buka && "rotate-90")} />
              {intervensi.length} intervensi
            </button>
          )}
        </div>

        {buka && (
          <div className="mt-2 grid gap-2 rounded-md bg-slate-50 px-3 py-2 @lg:grid-cols-2">
            {kelompok.map((g) => (
              <div key={g.k}>
                <p className="text-[11px] font-medium text-slate-500">{g.k}</p>
                <ul className="mt-0.5 grid gap-0.5">
                  {g.items.map((i, n) => (
                    <li key={n} className="flex gap-1.5 text-xs text-slate-800">
                      <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-slate-400" />
                      {i.teks}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {goal.evaluasi && (
          <p className="mt-1.5 border-l-2 border-slate-200 pl-2 text-xs text-slate-600">
            <span className="font-medium text-slate-700">Evaluasi:</span> {goal.evaluasi}
          </p>
        )}
        <p className="mt-1 text-[10px] text-slate-400">{goal.pencatat} · {fmtTglJam(goal.waktu)}</p>
      </div>

      <div className="flex items-start gap-1 @2xl:justify-end">
        <LencanaStatus label={st.label} badge={st.badge} dot={st.dot} />
        {bisaUbah && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button size="icon-xs" variant="ghost" aria-label={`Aksi sasaran ${ppa.label}`} className={cn(SENTUH, "text-slate-500")}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" data-accent="emerald" className="w-48">
              <DropdownMenuLabel className="text-xs text-slate-500">Capaian</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={goal.status} onValueChange={(v) => onCapaian(v as GoalStatusDTO)}>
                {GOAL_STATUS_OPTS.map((s) => (
                  <DropdownMenuRadioItem key={s} value={s} className="text-xs">{GOAL_STATUS_CFG[s].label}</DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-xs" onSelect={onUbah}><Pencil /> Ubah / evaluasi</DropdownMenuItem>
              <DropdownMenuItem className="text-xs text-red-700 focus:text-red-700" onSelect={onHapus}><Trash2 /> Hapus sasaran</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </li>
  );
}
