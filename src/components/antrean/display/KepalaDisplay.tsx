"use client";

// Kepala layar: logo & nama RS, kontrol (memudar saat diam, muncul saat pointer bergerak atau fokus),
// dan jam. Tombol yang labelnya tetap memakai aria-pressed; yang labelnya berganti tidak.

import type { ReactNode } from "react";
import Link from "next/link";
import { LogOut, Maximize2, Minimize2, Moon, Pause, Play, Settings2, Sun, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { cn } from "@/lib/ui/utils";
import { useWaktu } from "./displayShared";
import type { DisplayTema } from "./displayTema";

export interface KontrolDisplay {
  judul: string;
  diam: boolean;
  suara: boolean;
  onSuara: () => void;
  paused: boolean;
  onPaused: () => void;
  tema: DisplayTema;
  onTema: () => void;
  penuh: boolean;
  onPenuh: () => void;
  onAtur: () => void;
}

export function KepalaDisplay(k: KontrolDisplay) {
  const rs = useRsProfil();
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-(--j) gap-y-3">
      <div className="flex min-w-0 flex-1 basis-64 items-center gap-[0.6em] text-(length:--t-besar)">
        {rs.logoDataUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- logo RS berupa data-URI
          <img src={rs.logoDataUrl} alt="" className="size-[1.7em] shrink-0 rounded-xl bg-white object-contain p-[0.12em]" />
        )}
        <div className="min-w-0">
          <h1 className="truncate leading-tight font-semibold">{rs.nama}</h1>
          <p className="text-(length:--t-isi) leading-tight text-muted-foreground">{k.judul}</p>
        </div>
      </div>

      <div
        className={cn(
          "flex items-center gap-1 rounded-xl border border-border bg-card p-1 transition-opacity duration-300 focus-within:opacity-100",
          k.diam && "opacity-0",
        )}
      >
        <Tombol label="Suara panggilan" aktif={k.suara} onClick={k.onSuara}>
          {k.suara ? <Volume2 /> : <VolumeX />}
        </Tombol>
        <Tombol label={k.paused ? "Putar video dan info" : "Jeda video dan info"} onClick={k.onPaused}>
          {k.paused ? <Play /> : <Pause />}
        </Tombol>
        <Tombol label={k.tema === "terang" ? "Ganti ke tema gelap" : "Ganti ke tema terang"} onClick={k.onTema}>
          {k.tema === "terang" ? <Moon /> : <Sun />}
        </Tombol>
        <Tombol label={k.penuh ? "Keluar layar penuh" : "Layar penuh"} onClick={k.onPenuh}>
          {k.penuh ? <Minimize2 /> : <Maximize2 />}
        </Tombol>
        <Button type="button" size="sm" onClick={k.onAtur}>
          <Settings2 aria-hidden="true" />
          Atur tampilan
        </Button>
        <Button asChild variant="ghost" size="icon-sm">
          <Link href="/ehis-antrian" aria-label="Keluar dari display" title="Keluar dari display">
            <LogOut aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <Jam />
    </header>
  );
}

function Jam() {
  const kini = useWaktu(1000);
  return (
    <div className="ml-auto min-h-[1.95em] text-right text-(length:--t-besar)">
      <p className="leading-none font-medium tabular-nums">
        {kini ? kini.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "\u00a0"}
      </p>
      <p className="mt-[0.35em] text-(length:--t-isi) leading-tight text-muted-foreground">
        {kini?.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      </p>
    </div>
  );
}

function Tombol({ label, aktif, onClick, children }: { label: string; aktif?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={aktif}
      className={cn(aktif && "bg-secondary text-secondary-foreground")}
    >
      {children}
    </Button>
  );
}
