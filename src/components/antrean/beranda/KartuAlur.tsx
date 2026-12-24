import { useId } from "react";
import { Globe, MonitorSmartphone, Smartphone, Ticket, type LucideIcon } from "lucide-react";
import { KepalaKartu } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import type { AlurPasien, JumlahSumber, KunciTahap } from "@/lib/antrean/beranda/alurPasien";
import type { TungguPoli } from "@/lib/antrean/monitoring/monitoring";
import type { SumberAntrean } from "@/lib/schemas/antrean/nilai";
import { cn } from "@/lib/ui/utils";
import { SUMBER_LABEL } from "../board/boardShared";

const WARNA: Record<KunciTahap, string> = {
  belumHadir: "bg-neutral-300",
  admisi: "bg-emerald-500",
  poli: "bg-emerald-700",
  farmasi: "bg-emerald-900",
  selesai: "bg-neutral-400",
};

const IKON_SUMBER: Record<SumberAntrean, LucideIcon> = {
  Onsite: MonitorSmartphone,
  Loket: Ticket,
  MJKN: Smartphone,
  Website: Globe,
};

export function KartuAlur({
  alur,
  sumber,
  tungguPoli,
}: {
  alur: AlurPasien;
  sumber: readonly JumlahSumber[];
  tungguPoli: TungguPoli;
}) {
  const id = useId();
  const { tahap, gugur, total, terpadat } = alur;

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-4 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Alur pasien hari ini"
          deskripsi={`${total} antrean${gugur > 0 ? `, ${gugur} di antaranya batal atau tidak hadir` : ""}`}
        >
          {tungguPoli.n > 0 && (
            <BadgeNada tone={tungguPoli.tepat === tungguPoli.n ? "emerald" : "amber"} className="tabular-nums">
              {tungguPoli.tepat} dari {tungguPoli.n} dilayani poli dalam 60 mnt
            </BadgeNada>
          )}
        </KepalaKartu>

        <div aria-hidden="true" className="mx-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100">
          {tahap.map((t) => (
            <span
              key={t.key}
              className={cn(
                "h-full min-w-0 basis-0 transition-[flex-grow] duration-300 motion-reduce:transition-none",
                WARNA[t.key],
              )}
              style={{ flexGrow: t.jumlah }}
              hidden={t.jumlah === 0}
            />
          ))}
        </div>

        <ol className="grid grid-cols-2 gap-1 px-2 @lg:grid-cols-3 @3xl:grid-cols-5">
          {tahap.map((t) => (
            <li
              key={t.key}
              className={cn("flex min-w-0 flex-col gap-1 rounded-xl px-3 py-2.5", t.key === terpadat && "bg-emerald-50")}
            >
              <span className="flex h-6 items-center gap-1.5 text-[11px] text-muted-foreground">
                <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", WARNA[t.key])} />
                {t.label}
                {t.key === terpadat && (
                  <BadgeNada tone="emerald" className="bg-white">
                    Terpadat
                  </BadgeNada>
                )}
              </span>
              <span
                className={cn(
                  "text-2xl leading-none font-semibold tracking-tight tabular-nums",
                  t.jumlah === 0 && "text-slate-500",
                )}
              >
                {t.jumlah}
              </span>
              <span className="text-[11px] text-muted-foreground tabular-nums">{t.rincian}</span>
            </li>
          ))}
        </ol>

        <div className="mx-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-slate-100 pt-3 text-[11px]">
          <h3 className="text-muted-foreground">Nomor diambil lewat</h3>
          <dl className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            {sumber.map(({ sumber: s, jumlah }) => {
              const Ikon = IKON_SUMBER[s];
              return (
                <div key={s} className="flex items-center gap-1.5">
                  <dt className="flex items-center gap-1.5">
                    <Ikon className="size-3.5 text-slate-500" aria-hidden="true" />
                    {SUMBER_LABEL[s]}
                  </dt>
                  <dd className="font-semibold tabular-nums">{jumlah}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      </section>
    </Card>
  );
}
