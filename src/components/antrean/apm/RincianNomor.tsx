import { Fragment } from "react";
import type { BarisRincian } from "@/lib/antrean/apm/tiket";

export function RincianNomor({ baris }: { baris: readonly BarisRincian[] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-lg leading-snug">
      {baris.map(([label, nilai]) => (
        <Fragment key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 font-medium wrap-anywhere tabular-nums">{nilai}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
