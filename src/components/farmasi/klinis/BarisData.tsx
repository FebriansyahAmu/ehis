import type { ReactNode } from "react";

export interface ButirData {
  label: string;
  isi: ReactNode;
}

export function BarisData({ butir }: { butir: readonly (ButirData | false | null | undefined)[] }) {
  return (
    <dl className="grid gap-x-4 gap-y-1.5 text-xs @lg:grid-cols-[9rem_1fr]">
      {butir.filter((b): b is ButirData => !!b).map(({ label, isi }) => (
        <div key={label} className="contents">
          <dt className="text-slate-600">{label}</dt>
          <dd className="min-w-0 break-words whitespace-pre-line text-slate-900">{isi}</dd>
        </div>
      ))}
    </dl>
  );
}
