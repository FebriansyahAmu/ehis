"use client";

import { useMemo, useState } from "react";
import { Clock, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { PanelIsian } from "./PanelIsian";
import { triggerClasses, type TriggerVariant } from "./popoverShared";

const pad = (n: number) => String(n).padStart(2, "0");
const POP_W = 256;

export interface TimePickerProps {
  /** "HH:MM" (kontrak sama dengan <input type="time">). */
  value: string;
  onChange: (val: string) => void;
  /** Langkah menit pada grid (default 5). */
  minuteStep?: number;
  className?: string;
  placeholder?: string;
  variant?: TriggerVariant;
  id?: string;
}

export function TimePicker({
  value, onChange, minuteStep = 5, className, placeholder = "Pilih jam", variant = "default", id,
}: TimePickerProps) {
  const [open, setOpen] = useState(false);

  const [hh, mm] = useMemo(() => {
    const m = /^(\d{1,2}):(\d{1,2})$/.exec(value ?? "");
    return m ? [Number(m[1]), Number(m[2])] : [null, null];
  }, [value]);

  const hours = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  const minutes = useMemo(
    () => Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => i * minuteStep),
    [minuteStep],
  );

  const pickHour = (h: number) => onChange(`${pad(h)}:${pad(mm ?? 0)}`);
  const pickMinute = (m: number) => onChange(`${pad(hh ?? 0)}:${pad(m)}`);
  const setNow = () => {
    const d = new Date();
    const m = Math.round(d.getMinutes() / minuteStep) * minuteStep;
    onChange(`${pad(d.getHours())}:${pad(m % 60)}`);
  };

  const colCell = (active: boolean) =>
    cn(
      "flex h-9 items-center justify-center rounded-lg text-[12.5px] font-semibold tabular-nums transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300",
      active
        ? "bg-sky-600 text-white shadow-sm shadow-sky-200"
        : "text-slate-600 hover:bg-sky-50",
    );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger id={id} className={cn(triggerClasses(variant, open), className)}>
        <Clock size={14} className="shrink-0 text-slate-400" />
        <span className={cn("flex-1 text-left tabular-nums", hh !== null ? "text-slate-700" : "text-slate-400")}>
          {hh !== null ? `${pad(hh)}:${pad(mm ?? 0)}` : placeholder}
        </span>
        <ChevronDown size={14} className={cn("shrink-0 text-slate-400 transition-transform", open && "rotate-180")} />
      </PopoverTrigger>

      <PanelIsian aria-label="Pilih jam" style={{ width: POP_W }}>
        <div className="grid grid-cols-[1fr_auto_1fr] gap-2.5">
          {/* Jam */}
          <div>
            <p className="mb-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">Jam</p>
            <div className="grid grid-cols-3 gap-1">
              {hours.map((h) => (
                <button key={h} type="button" onClick={() => pickHour(h)} className={colCell(hh === h)}>
                  {pad(h)}
                </button>
              ))}
            </div>
          </div>

          <div className="w-px bg-slate-100" />

          {/* Menit */}
          <div>
            <p className="mb-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">Menit</p>
            <div className="grid grid-cols-2 gap-1">
              {minutes.map((m) => (
                <button key={m} type="button" onClick={() => pickMinute(m)} className={colCell(mm === m)}>
                  {pad(m)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2.5">
          <button
            type="button"
            onClick={setNow}
            className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-sky-600 transition hover:bg-sky-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            Sekarang
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          >
            Selesai
          </button>
        </div>
      </PanelIsian>
    </Popover>
  );
}
