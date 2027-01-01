import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/ui/utils";
import type { HasilNews2 } from "@/lib/vital/news2";
import { NADA_NEWS2 } from "./nadaVital";

export function LencanaNews2({ hasil }: { hasil: HasilNews2 }) {
  if (hasil.keadaan === "anak") return <p className="text-[11px] text-slate-600">NEWS2 hanya untuk umur 16 tahun ke atas</p>;
  if (hasil.keadaan === "kurang") return <p className="text-[11px] text-slate-600">NEWS2 belum bisa dihitung, kurang {hasil.kurang.join(", ")}</p>;
  const { lencana, label } = NADA_NEWS2[hasil.tingkat];
  return <Badge className={cn("border-0 tabular-nums", lencana)}>NEWS2 {hasil.skor}, {label}</Badge>;
}
