import { fmtJam } from "@/components/antrean/board/boardShared";
import { waktuSelesaiPoli } from "@/lib/antrean/farmasi/antreanFarmasi";
import { namaPasien, namaPoli } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { cn } from "@/lib/ui/utils";

const SOBEKAN = "absolute -left-2 size-4 rounded-full bg-background ring-1 transition-shadow duration-300 motion-reduce:transition-none";

export function TiketFarmasi({ antrean }: { antrean: AntreanDTO }) {
  const { nomorFarmasi: nomor, pasien } = antrean;
  const selesaiPoli = waktuSelesaiPoli(antrean);
  const garis = nomor ? "ring-emerald-200" : "ring-slate-200";

  return (
    <div
      className={cn(
        "relative flex overflow-hidden rounded-xl ring-1 transition-colors duration-300 ring-inset motion-reduce:transition-none",
        nomor ? "bg-emerald-50" : "bg-slate-50",
        garis,
      )}
    >
      <p className="flex w-32 shrink-0 flex-col justify-center gap-0.5 py-4 pl-4">
        <span className="text-[11px] text-muted-foreground">Nomor farmasi</span>
        {nomor ? (
          <span className="animate-in text-2xl font-semibold tracking-tight text-emerald-900 tabular-nums duration-300 fade-in zoom-in-90 motion-reduce:animate-none">
            {nomor}
          </span>
        ) : (
          <>
            <span aria-hidden="true" className="text-2xl font-semibold tracking-tight text-slate-300">
              FA-···
            </span>
            <span className="sr-only">belum diambil</span>
          </>
        )}
      </p>
      <span
        aria-hidden="true"
        className={cn("relative my-3 border-l border-dashed", nomor ? "border-emerald-300" : "border-slate-300")}
      >
        <span className={cn(SOBEKAN, garis, "-top-5")} />
        <span className={cn(SOBEKAN, garis, "-bottom-5")} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-4 py-4 text-xs text-muted-foreground">
        <p className="truncate text-sm font-semibold text-foreground">{namaPasien(antrean)}</p>
        <p className="truncate tabular-nums">{[pasien?.noRm, namaPoli(antrean)].filter(Boolean).join(" · ")}</p>
        <p className="tabular-nums">{selesaiPoli ? `Selesai diperiksa pukul ${fmtJam(selesaiPoli)}` : "Masih diperiksa di poli"}</p>
      </div>
    </div>
  );
}
