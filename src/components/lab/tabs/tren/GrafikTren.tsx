import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { TrenParameterDTO } from "@/lib/schemas/lab/trenLab";
import { cn } from "@/lib/ui/utils";
import { fmtTanggal, tampilFlag } from "./tampilTren";
import { skalaTren, type TitikTren } from "./skalaTren";

export function GrafikTren({ parameter, titik }: { parameter: TrenParameterDTO; titik: readonly TitikTren[] }) {
  const skala = skalaTren(titik, parameter);
  if (skala.titik.length < 2) {
    return (
      <p className="flex h-32 items-center justify-center rounded-lg bg-slate-50 px-4 text-center text-xs text-slate-600">
        {skala.titik.length === 0 ? "Hasilnya bukan angka, lihat tabel di bawah." : "Baru ada satu hasil. Grafik muncul mulai hasil kedua."}
      </p>
    );
  }
  const garis = skala.titik.map((t) => `${t.x},${t.y}`).join(" ");
  return (
    <TooltipProvider>
      <figure>
        <div className="relative mx-4 my-3 h-36">
          {skala.pita && (
            <div
              aria-hidden
              className="absolute -inset-x-4 border-y border-dashed border-emerald-300 bg-emerald-50"
              style={{ top: `${skala.pita.atas}%`, height: `${skala.pita.tinggi}%` }}
            />
          )}
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <polyline points={garis} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={2} strokeLinejoin="round" className="stroke-sky-600" />
          </svg>
          {skala.titik.map((t) => (
            <Tooltip key={t.labOrderId}>
              <TooltipTrigger
                aria-label={`${fmtTanggal(t.waktu)}: ${t.nilai} ${parameter.satuan}`}
                className="absolute flex size-6 -translate-1/2 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-sky-600"
                style={{ left: `${t.x}%`, top: `${t.y}%` }}
              >
                <span className={cn("size-2.5 rounded-full ring-2 ring-white", tampilFlag(t.flag).titik)} />
              </TooltipTrigger>
              <TooltipContent className="tabular-nums">
                <p className="font-semibold">{t.nilai} {parameter.satuan}</p>
                <p>{fmtTanggal(t.waktu)}</p>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
        <figcaption className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
          <span>{fmtTanggal(skala.titik[0].waktu)}</span>
          {skala.pita && <span>Area hijau: nilai rujukan {parameter.rujukan} {parameter.satuan}</span>}
          <span>{fmtTanggal(skala.titik[skala.titik.length - 1].waktu)}</span>
        </figcaption>
      </figure>
    </TooltipProvider>
  );
}
