import { cn } from "@/lib/ui/utils";

export const LEKAT_KIRI = "sticky left-0 z-1 border-r border-slate-200 bg-white text-left";

export function KepalaKelompok({ judul, kolom }: { judul: string; kolom: number }) {
  return (
    <tr>
      <th scope="rowgroup" colSpan={kolom + 1} className="h-6 border-b border-slate-100 bg-slate-50 text-left text-[11px] font-semibold text-slate-700">
        <span className="sticky left-0 inline-block px-2.5">{judul}</span>
      </th>
    </tr>
  );
}

export function NamaBaris({ label, satuan }: { label: string; satuan: string }) {
  return (
    <th scope="row" className={cn(LEKAT_KIRI, "h-7 border-b border-b-slate-100 px-2.5 font-medium whitespace-nowrap text-slate-800 group-hover:bg-slate-50")}>
      {label}{satuan && <span className="ml-1 text-[11px] font-normal text-slate-600">{satuan}</span>}
    </th>
  );
}
