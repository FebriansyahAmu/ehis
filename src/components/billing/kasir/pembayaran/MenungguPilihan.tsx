import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Spinner } from "@/components/ui/spinner";

export function MenungguPilihan({ sebutan, galat, onUlang }: { sebutan: string; galat: string | null; onUlang: () => void }) {
  if (galat) return <GalatMuatan sebutan={sebutan} adaData={false} galat={galat} onUlang={onUlang} />;
  return (
    <p className="flex items-center gap-2 rounded-xl bg-white p-4 text-xs text-muted-foreground ring-1 ring-slate-200">
      <Spinner aria-hidden="true" /> Memuat {sebutan.toLowerCase()}…
    </p>
  );
}
