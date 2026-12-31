import { CircleCheck, CircleDashed } from "lucide-react";
import type { Arah } from "@/lib/intensif/kriteria/kriteria";
import { kriteriaTerpenuhi, type HitunganButir } from "@/lib/intensif/kriteria/penilaian";
import { cn } from "@/lib/ui/utils";

const HASIL: Record<Arah, { ya: string; tidak: string }> = {
  Masuk: { ya: "Memenuhi kriteria masuk", tidak: "Belum memenuhi kriteria masuk" },
  Keluar: { ya: "Memenuhi kriteria keluar", tidak: "Belum memenuhi kriteria keluar" },
};

export function RingkasanKriteria({ arah, hitungan }: { arah: Arah; hitungan: HitunganButir }) {
  const { jumlah, terpenuhi } = hitungan;
  const cukup = kriteriaTerpenuhi(arah, hitungan);
  const Ikon = cukup ? CircleCheck : CircleDashed;
  return (
    <div role="status" className={cn("rounded-lg px-3 py-2.5", cukup ? "bg-emerald-50 text-emerald-950" : "bg-slate-100 text-slate-800")}>
      <p className="flex items-center gap-1.5 text-xs font-semibold">
        <Ikon aria-hidden="true" className={cn("size-3.5 shrink-0", cukup ? "text-emerald-700" : "text-slate-500")} />
        {HASIL[arah][cukup ? "ya" : "tidak"]}
      </p>
      <p className="mt-0.5 text-[11px] tabular-nums">{terpenuhi} dari {jumlah} kriteria ditandai</p>
    </div>
  );
}
