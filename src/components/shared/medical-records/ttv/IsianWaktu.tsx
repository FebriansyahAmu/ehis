import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toLocalInputValue } from "@/lib/time/localTime";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { cn } from "@/lib/ui/utils";

interface Props {
  id: string;
  waktu: string | null;
  galat?: string;
  wajib?: boolean;
  onUbah: (waktu: string | null) => void;
}

export function IsianWaktu({ id, waktu, galat, wajib = false, onUbah }: Props) {
  const kunci = kunciMedan(id, "waktuObservasi");
  return (
    <div data-medan={kunci} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {waktu === null ? (
        <>
          <span className="text-xs text-slate-700">Jam pengukuran: <span className="font-semibold">sekarang</span></span>
          <Button type="button" variant="outline" size="xs" onClick={() => onUbah(toLocalInputValue(new Date().toISOString()))} className={cn(SENTUH, "bg-white")}>
            Jam lain
          </Button>
        </>
      ) : (
        <>
          <Label htmlFor={kunci} className="text-xs text-slate-800">Jam pengukuran</Label>
          <div className="w-60 max-w-full"><DateTimePicker id={kunci} value={waktu} onChange={onUbah} /></div>
          {!wajib && (
            <Button type="button" variant="ghost" size="xs" onClick={() => onUbah(null)} className={SENTUH}>Pakai jam sekarang</Button>
          )}
        </>
      )}
      {galat && <p className="w-full text-[11px] text-rose-700">{galat}</p>}
    </div>
  );
}
