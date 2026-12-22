"use client";

import type { ReactNode } from "react";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { useWaktu } from "../display/displayShared";

/** Identitas rumah sakit dan jam. `children` = tombol di ujung kanan. */
export function KepalaApm({ children }: { children?: ReactNode }) {
  const rs = useRsProfil();
  const kini = useWaktu(60_000);

  return (
    <header className="flex shrink-0 items-center gap-4 border-b border-border bg-background px-6 py-3">
      {rs.logoDataUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- logo RS berupa data-URI
        <img src={rs.logoDataUrl} alt="" className="size-12 shrink-0 object-contain" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg leading-tight font-semibold">{rs.nama}</p>
        <p className="truncate text-base leading-tight text-muted-foreground">Anjungan pendaftaran mandiri</p>
      </div>
      {kini && (
        <time dateTime={kini.toISOString()} className="shrink-0 text-right leading-tight tabular-nums">
          <span className="block text-xl font-semibold">{kini.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span>
          <span className="block text-base text-muted-foreground @max-2xl:hidden">
            {kini.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </span>
        </time>
      )}
      {children}
    </header>
  );
}
