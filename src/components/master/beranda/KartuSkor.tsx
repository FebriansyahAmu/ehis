import { useId, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { belumLengkap, palingKurang, skorKesiapan, type KesiapanTampil } from "@/lib/master/beranda/kesiapan";
import { cn } from "@/lib/ui/utils";
import { angka } from "./labelMaster";
import { TautanBila, useBolehBuka } from "./tautanMaster";

const TAUTAN_TERANG =
  "group transition-colors outline-none hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-white";

const CINCIN = cn(
  "size-24 appearance-none rounded-full border-0 forced-color-adjust-none",
  "bg-[conic-gradient(var(--isi)_calc(var(--nilai)*1%),var(--jalur)_0)] [--isi:white] [--jalur:rgb(255_255_255/0.18)]",
  "mask-[radial-gradient(farthest-side,transparent_calc(100%-9px),black_calc(100%-8px))]",
  "forced-colors:[--isi:CanvasText] forced-colors:[--jalur:GrayText]",
  "[&::-moz-progress-bar]:hidden [&::-webkit-progress-bar]:hidden",
);

function Cincin({ nilai, label }: { nilai: number; label: string }) {
  return (
    <div className="relative grid shrink-0 place-items-center">
      <progress value={nilai} max={100} aria-label={label} aria-valuetext={`${nilai} persen`} className={CINCIN} style={{ "--nilai": nilai } as CSSProperties} />
      <span aria-hidden="true" className="absolute text-2xl leading-none font-semibold tracking-tight tabular-nums">
        {nilai}
        <span className="text-sm font-medium text-emerald-100">%</span>
      </span>
    </div>
  );
}

export function KartuSkor({ kesiapan, maks }: { kesiapan: readonly KesiapanTampil[]; maks: number }) {
  const id = useId();
  const bolehBuka = useBolehBuka();
  const skor = skorKesiapan(kesiapan);
  if (skor === null) return null;
  const kurang = kesiapan.filter(belumLengkap).length;

  return (
    <Card className={cn(KARTU, "bg-emerald-800 text-white")}>
      <section aria-labelledby={`${id}-judul`} className="flex h-full flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-center gap-4">
          <Cincin nilai={skor} label="Kelengkapan data master" />
          <div className="min-w-0">
            <h2 id={`${id}-judul`} className="text-sm font-semibold">
              Kelengkapan data master
            </h2>
            <p className="mt-1 text-xs/relaxed text-emerald-100 tabular-nums">
              {kurang === 0
                ? `Semua dari ${kesiapan.length} pemeriksaan sudah lengkap.`
                : `${kesiapan.length - kurang} dari ${kesiapan.length} pemeriksaan sudah lengkap, ${kurang} masih kurang.`}
            </p>
          </div>
        </div>

        {kurang > 0 && (
          <div className="mt-auto">
            <h3 className="text-[11px] font-medium text-emerald-100">Paling perlu dilengkapi</h3>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {palingKurang(kesiapan, maks).map(({ kunci, label, akibat, href, terisi, total }) => (
                <li key={kunci}>
                  <TautanBila href={href} boleh={bolehBuka(href)} className="flex items-center gap-3 rounded-lg bg-white/10 px-3 py-2" kelasTautan={TAUTAN_TERANG}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold">{label}</span>
                      <span className="block truncate text-[11px] text-emerald-100">{akibat}</span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold tabular-nums">
                      {angka(terisi)}
                      <span className="font-normal text-emerald-100">/{angka(total)}</span>
                    </span>
                    {bolehBuka(href) && (
                      <ArrowRight aria-hidden="true" className="size-3.5 shrink-0 text-emerald-100 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                    )}
                  </TautanBila>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </Card>
  );
}
