import type { ReactNode } from "react";
import { HARI } from "@/lib/antrean/aturan/hari";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";
import { cn } from "@/lib/ui/utils";
import { BadgeJadwal } from "./BadgeJadwal";
import { SelHari, type AksiSesi } from "./SelHari";

export function TabelPekan({
  jadwal,
  hari,
  judulId,
  aksi,
  menu,
}: {
  jadwal: readonly JadwalDokterDTO[];
  hari: number;
  judulId: string;
  aksi?: AksiSesi;
  menu?: (jadwal: JadwalDokterDTO) => ReactNode;
}) {
  return (
    <div
      role="region"
      tabIndex={0}
      aria-labelledby={judulId}
      className="@container relative max-h-[70dvh] overflow-auto outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <table className="w-full border-collapse text-left text-xs @max-4xl:block">
        <thead className="sticky top-0 z-20 bg-card shadow-[inset_0_-1px_0_var(--color-slate-200)] @max-4xl:sr-only">
          <tr className="text-[11px] text-muted-foreground">
            <th scope="col" className="px-4 py-2 font-medium">
              Dokter
            </th>
            {HARI.map((nama, i) => (
              <th
                key={nama}
                scope="col"
                className={cn("px-3 py-2 align-top font-medium", i + 1 === hari && "bg-emerald-50 text-emerald-900")}
              >
                {nama}
                {i + 1 === hari && <span className="block text-[10px] font-normal">Hari ini</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="@max-4xl:block">
          {jadwal.map((j) => (
            <tr
              key={j.id}
              className="border-b border-slate-100 last:border-0 @max-4xl:flex @max-4xl:flex-wrap @max-4xl:gap-1.5 @max-4xl:px-4 @max-4xl:py-3"
            >
              <th scope="row" className="min-w-52 px-4 py-2 align-top font-medium @max-4xl:w-full @max-4xl:p-0">
                <span className="flex items-start gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="block">{j.dokter.nama}</span>
                    <span className="block text-[11px] font-normal text-muted-foreground">{j.poli.nama}</span>
                    <span className="mt-1 flex flex-wrap gap-1 empty:hidden">
                      <BadgeJadwal jadwal={j} />
                    </span>
                  </span>
                  {menu?.(j)}
                </span>
              </th>
              {HARI.map((nama, i) => (
                <SelHari key={nama} jadwal={j} hari={i + 1} hariIni={i + 1 === hari} aksi={aksi} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
