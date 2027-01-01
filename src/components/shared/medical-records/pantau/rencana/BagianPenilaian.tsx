import type { PenilaianHarian } from "@/lib/intensif/rencana/penilaianHarian";
import { jamLokal } from "@/lib/time/localTime";

export function BagianPenilaian({ penilaian }: { penilaian: readonly PenilaianHarian[] }) {
  return (
    <dl className="grid grid-cols-[3.75rem_minmax(0,1fr)] gap-y-0.5">
      {penilaian.map(({ kunci, label, jumlah, wajib, terakhirAt }) => (
        <div key={kunci} className="contents">
          <dt className="text-slate-600">{label}</dt>
          <dd className="flex flex-wrap items-baseline gap-x-2 text-slate-900">
            <span className="font-medium">{wajib > 0 ? `${jumlah} dari ${wajib}` : `${jumlah} kali`}</span>
            {jumlah < wajib && <span className="font-semibold text-amber-800">kurang {wajib - jumlah}</span>}
            {terakhirAt && <span className="text-[11px] text-slate-600">terakhir jam <time dateTime={terakhirAt}>{jamLokal(terakhirAt)}</time></span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
