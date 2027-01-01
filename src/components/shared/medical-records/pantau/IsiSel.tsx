import type { Sel } from "@/lib/intensif/pantau/baca";

export function IsiSel({ sel: { nilai, tanda, arti, tidakDinilai }, ditarik }: { sel: Sel; ditarik: boolean }) {
  if (nilai === null) return tidakDinilai && <span className="text-slate-600">TN<span className="sr-only">, tidak dinilai: {tidakDinilai}</span></span>;
  return (
    <span className={ditarik ? "font-normal text-slate-500 line-through" : undefined}>
      {nilai}
      {tanda && <span aria-hidden="true" className="ml-0.5 text-[10px] font-normal text-slate-600">{tanda}</span>}
      {arti && <span className="sr-only">, {arti}</span>}
    </span>
  );
}
