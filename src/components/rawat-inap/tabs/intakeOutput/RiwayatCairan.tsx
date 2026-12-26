import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { hariDinasKe, riwayatBalans, type BalansHari, type SumberBalans } from "@/lib/cairan/balans";
import { SHIFT } from "@/lib/shift/jamShift";
import { tanggalKalender } from "@/lib/time/localTime";
import { TandaBalans } from "./TandaBalans";
import { mL, selisihMl, tulisIwl } from "./katalogCairan";

const SEL = "px-3 py-1.5 text-right tabular-nums";

function RincianShift({ hari }: { hari: BalansHari }) {
  return (
    <div className="relative overflow-x-auto border-t border-slate-100">
      <table className="w-full min-w-96 text-xs">
        <thead className="text-slate-600">
          <tr>
            <th scope="col" className="px-3 py-1.5 text-left font-medium">Shift</th>
            <th scope="col" className={`${SEL} font-medium`}>Masuk</th>
            <th scope="col" className={`${SEL} font-medium`}>Keluar</th>
            <th scope="col" className={`${SEL} font-medium`}>IWL</th>
            <th scope="col" className={`${SEL} font-medium`}>Balans</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-900">
          {SHIFT.map((shift) => {
            const { masuk, keluar, iwl, selisih } = hari.perShift[shift];
            return (
              <tr key={shift}>
                <th scope="row" className="px-3 py-1.5 text-left font-medium">{shift}</th>
                <td className={SEL}>{mL(masuk)}</td>
                <td className={SEL}>{mL(keluar)}</td>
                <td className={SEL}>{tulisIwl(iwl)}</td>
                <td className={`${SEL} font-medium`}>{selisihMl(selisih)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function RiwayatCairan({ sumber }: { sumber: SumberBalans }) {
  const riwayat = riwayatBalans(sumber);
  if (riwayat.length === 0) {
    return <p className="rounded-xl bg-white py-12 text-center text-xs text-slate-600 shadow-xs ring-1 ring-slate-200">Belum ada cairan yang dicatat selama perawatan ini.</p>;
  }
  const total = riwayat.reduce((n, h) => n + h.selisih, 0);
  const kosong = riwayat.filter((h) => !h.tercatat).length;
  const tanpaIwl = riwayat.some((h) => h.iwl === null);

  return (
    <div className="space-y-3">
      <section className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
        <h3 className="text-sm font-semibold text-slate-900">Jumlah {riwayat.length} hari</h3>
        <span className="text-sm font-semibold text-slate-900 tabular-nums">{selisihMl(total)}</span>
        <TandaBalans selisih={total} />
        {kosong > 0 && <span className="text-[11px] text-amber-800">{kosong} hari tanpa catatan cairan, hanya dikurangi IWL</span>}
        {tanpaIwl && <span className="text-[11px] text-amber-800">Sebagian hari belum dikurangi IWL karena berat badan belum diukur</span>}
      </section>
      <ul className="space-y-2">
        {riwayat.map((hari, i) => (
          <li key={hari.tanggal} className="overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-slate-200">
            <Collapsible defaultOpen={i === 0}>
              <CollapsibleTrigger asChild>
                <Button type="button" variant="ghost" className="group flex h-auto w-full flex-wrap justify-start gap-x-4 gap-y-1 rounded-none px-4 py-3 text-xs whitespace-normal">
                  <span className="font-semibold text-slate-900">{tanggalKalender(hari.tanggal)}</span>
                  <span className="font-normal text-slate-600">Hari ke-{hariDinasKe(sumber.aturan, sumber.masa, hari.tanggal)}</span>
                  {!hari.tercatat && <span className="font-normal text-amber-800">Belum ada catatan</span>}
                  <span className="ml-auto font-semibold text-slate-900 tabular-nums">{selisihMl(hari.selisih)}</span>
                  {hari.tercatat && <TandaBalans selisih={hari.selisih} />}
                  <ChevronDown aria-hidden="true" className="size-4 text-slate-500 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent><RincianShift hari={hari} /></CollapsibleContent>
            </Collapsible>
          </li>
        ))}
      </ul>
    </div>
  );
}
