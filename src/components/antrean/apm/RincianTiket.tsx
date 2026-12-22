import { Fragment } from "react";
import { rincianTiket } from "@/lib/antrean/apm/tiket";
import type { TiketDTO } from "@/lib/schemas/antrean/anjungan";

export function RincianTiket({ tiket }: { tiket: TiketDTO }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-lg leading-snug">
      {[...rincianTiket(tiket), ["Kode booking", tiket.kodebooking]].map(([label, nilai]) => (
        <Fragment key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 font-medium wrap-anywhere tabular-nums">{nilai}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
