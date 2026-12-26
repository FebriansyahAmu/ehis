import type { ReactNode } from "react";
import { cn } from "@/lib/ui/utils";

interface Props {
  kolom: string[];
  baris: { id: string; sel: ReactNode[] }[];
}

export function TabelOrder({ kolom, baris }: Props) {
  const terakhir = kolom.length - 1;
  return (
    <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-slate-200">
      <table className="w-full text-[11px]">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50 text-slate-600">
            {kolom.map((judul, i) => (
              <th key={judul} scope="col" className={cn("px-2.5 py-1.5 font-medium", i === terakhir ? "text-right" : "text-left")}>{judul}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {baris.map(({ id, sel }) => (
            <tr key={id}>
              {sel.map((isi, i) => (
                <td key={kolom[i]} className={cn("px-2.5 py-1.5 text-slate-700", i === terakhir && "text-right tabular-nums")}>{isi}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CatatanOrder({ judul, isi }: { judul: string; isi: string | null }) {
  if (!isi) return null;
  return <p className="mt-2 text-[11px] text-slate-600"><span className="font-semibold">{judul}:</span> {isi}</p>;
}
