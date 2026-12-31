import { CircleAlert } from "lucide-react";
import { SEBUTAN_SYARAT, type Syarat } from "@/lib/intensif/keluar";

export function DaftarKurang({ judul, kurang }: { judul: string; kurang: readonly Syarat[] }) {
  if (kurang.length === 0) return null;
  return (
    <div role="status" className="rounded-lg bg-amber-50 px-3 py-2.5 text-xs/relaxed text-amber-950">
      <p className="flex items-center gap-1.5 font-semibold"><CircleAlert aria-hidden="true" className="size-3.5 shrink-0 text-amber-700" />{judul}</p>
      <ul className="mt-1 space-y-0.5 pl-5">
        {kurang.map(({ kunci, ket }) => <li key={kunci}><span className="font-medium">{SEBUTAN_SYARAT[kunci]}</span>: {ket}</li>)}
      </ul>
    </div>
  );
}
