import { useSaat } from "@/hooks/useSaat";
import { tulisJeda } from "@/lib/intensif/rencana/jeda";
import type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";
import type { KeadaanRencanaDTO } from "@/lib/schemas/intensif/rencanaPantau";
import { cn } from "@/lib/ui/utils";
import { bacaJadwal } from "../../ttv/bacaJadwal";
import { tulisAsalJeda } from "./teksRencana";

export function BagianJadwal({ jadwal: { jedaMenit, asal, jatuhTempoAt }, rencana }: { jadwal: NonNullable<LembarPantauDTO["jadwal"]>; rencana: KeadaanRencanaDTO }) {
  const { lewat, teks } = bacaJadwal(new Date(jatuhTempoAt), new Date(useSaat()));
  return (
    <>
      <p className="text-slate-900"><span className="font-semibold">Tiap {tulisJeda(jedaMenit)}</span></p>
      <p className={cn("mt-0.5", lewat ? "font-semibold text-rose-700" : "text-slate-700")}>{teks}</p>
      <p className="mt-0.5 text-[11px]/relaxed break-words text-slate-600">{tulisAsalJeda(asal, rencana)}</p>
    </>
  );
}
