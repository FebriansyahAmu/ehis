import { useId, useState } from "react";
import Link from "next/link";
import { CalendarClock, ChevronDown, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { KARTU, Meter } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { teksJam } from "@/lib/antrean/apm/tiket";
import type { PoliHariIni, PraktikPoli } from "@/lib/antrean/beranda/poliHariIni";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "../shared/antreanUi";
import { JumlahMenunggu, LamaTunggu } from "./berandaUi";

const RINGKAS = 6;

function teksPraktik(p: PraktikPoli): string {
  switch (p.keadaan) {
    case "berlangsung":
      return `${p.dokter} dokter praktik sampai ${teksJam(p.sampai)}`;
    case "akan":
      return `Praktik mulai ${teksJam(p.mulai)}`;
    case "selesai":
      return `Praktik selesai ${teksJam(p.sampai)}`;
    case "tidakAda":
      return "Tidak ada jadwal praktik hari ini";
  }
}

const TITIK_PRAKTIK: Record<PraktikPoli["keadaan"], string> = {
  berlangsung: "bg-emerald-500",
  akan: "bg-sky-500",
  selesai: "bg-slate-300",
  tidakAda: "bg-amber-500",
};

export function KartuPoli({
  daftar,
  galat,
  bisaAtur,
  onUlang,
}: {
  daftar: readonly PoliHariIni[];
  galat: string | null;
  bisaAtur: boolean;
  onUlang: () => void;
}) {
  const id = useId();
  const [semua, setSemua] = useState(false);
  const tampil = semua ? daftar : daftar.slice(0, RINGKAS);

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-2 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Poli hari ini" deskripsi="Yang paling banyak menunggu di atas">
          {bisaAtur && (
            <Button asChild variant="ghost" size="xs" className={SENTUH}>
              <Link href="/ehis-antrian/pengaturan?tab=jadwal">
                <CalendarClock aria-hidden="true" />
                Jadwal dokter
              </Link>
            </Button>
          )}
        </KepalaKartu>

        {galat && (
          <GalatSederhana judul="Jadwal dokter belum termuat" pesan={galat} onUlang={onUlang} className="mx-4 w-auto" />
        )}
        {daftar.length === 0 && !galat && (
          <KosongData ikon={Stethoscope} judul="Tidak ada poli yang praktik hari ini" deskripsi="Poli tampil di sini sesuai jadwal dokter atau begitu ada antreannya." />
        )}
        {daftar.length > 0 && (
          <ul id={`${id}-daftar`} className="flex flex-col divide-y divide-slate-100 px-4">
            {tampil.map((p) => (
              <BarisPoli key={p.locationId} poli={p} />
            ))}
          </ul>
        )}

        {daftar.length > RINGKAS && (
          <div className="px-4">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-expanded={semua}
              aria-controls={`${id}-daftar`}
              onClick={() => setSemua((v) => !v)}
              className={cn(SENTUH, "-ml-1.5 text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900")}
            >
              <ChevronDown aria-hidden="true" className={cn("transition-transform motion-reduce:transition-none", semua && "rotate-180")} />
              {semua ? "Tampilkan lebih sedikit" : `Tampilkan semua (${daftar.length} poli)`}
            </Button>
          </div>
        )}
      </section>
    </Card>
  );
}

function BarisPoli({ poli: p }: { poli: PoliHariIni }) {
  const persen = p.kuota > 0 ? p.terpakai / p.kuota : 0;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-2.5 @xl:grid-cols-[minmax(0,1fr)_8.5rem_9rem]">
      <div className="min-w-0">
        <h3 className="truncate text-xs font-semibold">{p.nama}</h3>
        {p.praktik && <Praktik praktik={p.praktik} />}
      </div>

      <div className="flex flex-col items-end gap-0.5">
        <JumlahMenunggu n={p.menunggu} />
        {(p.terlama !== null || p.dilayani > 0) && (
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
            {p.dilayani > 0 && <span>{p.dilayani} dilayani</span>}
            {p.terlama !== null && <LamaTunggu menit={p.terlama} />}
          </p>
        )}
      </div>

      <div className="col-span-2 flex items-center gap-2 @xl:col-span-1 @xl:flex-col @xl:items-stretch @xl:gap-1">
        {p.kuota > 0 ? (
          <>
            <Meter
              value={Math.min(p.terpakai, p.kuota)}
              max={p.kuota}
              tone={persen >= 1 ? "rose" : persen >= 0.8 ? "amber" : "emerald"}
              label={`Kuota ${p.nama} terpakai`}
              className="min-w-0 flex-1 @xl:flex-none"
            />
            <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
              {p.terpakai} dari {p.kuota} kuota
            </span>
          </>
        ) : (
          <span className="text-[11px] text-muted-foreground tabular-nums">{p.terpakai} antrean, tanpa kuota</span>
        )}
      </div>
    </li>
  );
}

function Praktik({ praktik }: { praktik: PraktikPoli }) {
  return (
    <p
      className={cn(
        "flex items-center gap-1.5 text-[11px] tabular-nums",
        praktik.keadaan === "tidakAda" ? "text-amber-800" : "text-muted-foreground",
      )}
    >
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", TITIK_PRAKTIK[praktik.keadaan])} />
      {teksPraktik(praktik)}
    </p>
  );
}
