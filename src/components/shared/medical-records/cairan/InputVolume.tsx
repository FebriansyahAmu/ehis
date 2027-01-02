import { Input } from "@/components/ui/input";
import { rapikanVolume } from "./isianCairan";

export function InputVolume({ kunci, volume, galat, ket, onUbah }: { kunci: string; volume: string; galat?: string; ket?: string; onUbah: (volume: string) => void }) {
  return (
    <div className="relative">
      <Input
        id={kunci}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={volume}
        onChange={(e) => onUbah(rapikanVolume(e.target.value))}
        aria-invalid={galat ? true : undefined}
        aria-describedby={[galat && `${kunci}-galat`, ket].filter(Boolean).join(" ") || undefined}
        className="h-8 bg-white pr-9 text-right font-semibold tabular-nums"
      />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-slate-500">mL</span>
    </div>
  );
}
