import { useId } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { KepalaKartu } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { HARI_SEGERA, type IzinPraktik } from "@/lib/master/beranda/izinPraktik";
import { tanggalKalender } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { angka } from "./labelMaster";

const KEADAAN = [
  { kunci: "lewat", label: "Sudah lewat", warna: "bg-rose-600" },
  { kunci: "segera", label: `Habis ≤ ${HARI_SEGERA} hari`, warna: "bg-amber-500" },
  { kunci: "berlaku", label: "Masih berlaku", warna: "bg-emerald-600" },
  { kunci: "belumDiisi", label: "Belum diisi", warna: "bg-slate-300" },
] as const;

function sebutSisa(hari: number): string {
  if (hari < 0) return `Lewat ${angka(-hari)} hari`;
  return hari === 0 ? "Habis hari ini" : `${angka(hari)} hari lagi`;
}

export function KartuIzinPraktik({ izin }: { izin: IzinPraktik }) {
  const id = useId();
  const terisi = KEADAAN.filter(({ kunci }) => izin[kunci] > 0);
  if (terisi.length === 0) return null;

  return (
    <Card className={cn(KARTU, "flex-1")}>
      <section aria-labelledby={`${id}-judul`} className="@container flex h-full flex-col justify-center gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Masa berlaku SIP" deskripsi="Surat izin praktik dokter yang aktif">
          <Button asChild variant="secondary" size="xs" className={SENTUH}>
            <Link href="/ehis-master/dokter">
              Buka dokter
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </KepalaKartu>
        <div aria-hidden="true" className="mx-4 flex h-2 gap-0.5 overflow-hidden rounded-full">
          {terisi.map(({ kunci, warna }) => (
            <span key={kunci} className={cn("h-full", warna)} style={{ flexGrow: izin[kunci] }} />
          ))}
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 px-4 text-xs @xl:grid-cols-4">
          {KEADAAN.map(({ kunci, label, warna }) => (
            <div key={kunci} className="flex items-center gap-2">
              <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-[2px]", warna)} />
              <dt className="min-w-0 flex-1 truncate text-muted-foreground">{label}</dt>
              <dd className="font-semibold tabular-nums">{angka(izin[kunci])}</dd>
            </div>
          ))}
        </dl>
        {izin.perluDiurus.length > 0 && (
          <ul className="flex flex-col px-4">
            {izin.perluDiurus.map(({ id: dokterId, nama, spesialis, berlakuHingga, sisaHari }) => (
              <li key={dokterId} className="flex items-center gap-3 border-t border-slate-100 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold">{nama}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {spesialis}, sampai {tanggalKalender(berlakuHingga)}
                  </span>
                </span>
                <BadgeNada tone={sisaHari < 0 ? "rose" : "amber"} className="shrink-0 tabular-nums">
                  {sebutSisa(sisaHari)}
                </BadgeNada>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}
