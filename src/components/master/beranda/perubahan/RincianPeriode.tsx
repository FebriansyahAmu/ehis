import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { SUMBER_PERUBAHAN, totalPerubahan, type BarisPerubahan } from "@/lib/master/beranda/perubahan";
import { cn } from "@/lib/ui/utils";
import { angka, labelPeriode } from "../labelMaster";
import { TAUTAN_BARIS, TautanBila, useBolehBuka } from "../tautanMaster";
import { seriTerisi } from "./seriPerubahan";

const MAKS_BARIS = 6;

const sebutContoh = ({ contoh, ...n }: BarisPerubahan): string => {
  const sisa = totalPerubahan(n) - contoh.length;
  return `${contoh.join(", ")}${sisa > 0 ? ", dan lainnya" : ""}`;
};

export function RincianPeriode({ periode, baris }: { periode: string; baris: readonly BarisPerubahan[] }) {
  const bolehBuka = useBolehBuka();
  const [semua, setSemua] = useState(false);
  const tampil = semua ? baris : baris.slice(0, MAKS_BARIS);
  const total = baris.reduce((jumlah, b) => jumlah + totalPerubahan(b), 0);

  return (
    <div className="flex flex-col gap-1.5">
      <p aria-live="polite" className="px-4 text-xs text-muted-foreground tabular-nums">
        <span className="font-semibold text-foreground">{labelPeriode(periode)}</span>, {total > 0 ? `${angka(total)} perubahan` : "tidak ada perubahan"}
      </p>
      {tampil.length > 0 && (
        <ul className="grid grid-cols-1 gap-x-4 px-2 @xl:grid-cols-2">
          {tampil.map((b) => {
            const { label, href } = SUMBER_PERUBAHAN[b.sumber];
            return (
              <li key={b.sumber}>
                <TautanBila href={href} boleh={bolehBuka(href)} className="block h-full rounded-xl px-2 py-2" kelasTautan={TAUTAN_BARIS}>
                  <span className="block text-xs font-semibold">{label}</span>
                  <span className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-slate-700 tabular-nums">
                    {seriTerisi(b).map(({ kunci, warna, teks }) => (
                      <span key={kunci} className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className={cn("size-2 rounded-[2px]", warna)} />
                        {teks}
                      </span>
                    ))}
                  </span>
                  {b.contoh.length > 0 && <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{sebutContoh(b)}</span>}
                </TautanBila>
              </li>
            );
          })}
        </ul>
      )}
      {baris.length > MAKS_BARIS && (
        <Button type="button" variant="ghost" size="xs" aria-expanded={semua} onClick={() => setSemua(!semua)} className={cn(SENTUH, "mx-4 self-start")}>
          <ChevronDown aria-hidden="true" className={cn("transition-transform motion-reduce:transition-none", semua && "rotate-180")} />
          {semua ? "Tampilkan sebagian" : `Tampilkan semua (${baris.length})`}
        </Button>
      )}
    </div>
  );
}
