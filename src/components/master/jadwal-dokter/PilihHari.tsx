import { Button } from "@/components/ui/button";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { HARI } from "@/lib/antrean/aturan/hari";
import { cn } from "@/lib/ui/utils";

export function PilihHari({
  id,
  nilai,
  banyak,
  galat,
  onUbah,
}: {
  id: string;
  nilai: readonly number[];
  banyak: boolean;
  galat?: string;
  onUbah: (hari: number[]) => void;
}) {
  function pilih(hari: number) {
    if (!banyak) onUbah([hari]);
    else onUbah(nilai.includes(hari) ? nilai.filter((h) => h !== hari) : [...nilai, hari]);
  }

  return (
    <div
      id={id}
      role="group"
      tabIndex={-1}
      aria-labelledby={`${id}-label`}
      aria-describedby={galat ? `${id}-ket` : undefined}
      className="flex flex-col gap-1.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span id={`${id}-label`} className="text-xs font-medium">
        {banyak ? "Hari praktik (bisa lebih dari satu)" : "Hari praktik"}
      </span>
      <div className="flex flex-wrap gap-1">
        {HARI.map((nama, i) => (
          <Button
            key={nama}
            type="button"
            size="xs"
            variant="secondary"
            aria-pressed={nilai.includes(i + 1)}
            onClick={() => pilih(i + 1)}
            className={cn(SENTUH, "aria-pressed:bg-emerald-700 aria-pressed:text-white")}
          >
            {nama}
          </Button>
        ))}
      </div>
      {galat && (
        <p id={`${id}-ket`} className="text-[11px] text-rose-700">
          {galat}
        </p>
      )}
    </div>
  );
}
