import { useState } from "react";
import { Trash2 } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import type { IOEntryDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import { SHIFT } from "@/lib/shift/jamShift";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { KonfirmasiHapus } from "../carePlan/carePlanUi";
import { ARAH, labelKategori, mL } from "./katalogCairan";

function BarisCairan({ entri, onHapus }: { entri: IOEntryDTO; onHapus: () => void }) {
  const nama = labelKategori(entri.tipe, entri.kategori);
  return (
    <li className="flex items-start gap-3 py-2">
      <span className="w-10 shrink-0 pt-0.5 text-xs text-slate-500 tabular-nums">{entri.waktu}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-900">
          {nama}
          {entri.subKategori && <span className="font-normal text-slate-600">, {entri.subKategori}</span>}
        </p>
        <p className="text-[11px] text-slate-500">{[entri.catatan, entri.pencatat].filter(Boolean).join(" · ")}</p>
      </div>
      <p className="shrink-0 text-right">
        <span className={cn("block text-xs font-semibold tabular-nums", entri.tipe === "intake" ? "text-sky-800" : "text-amber-800")}>{mL(entri.volume)}</span>
        <span className="text-[11px] text-slate-500">{ARAH[entri.tipe]}</span>
      </p>
      <Button type="button" variant="ghost" size="icon-xs" className={cn(SENTUH, "text-slate-500 hover:text-rose-700")} onClick={onHapus} aria-label={`Hapus ${nama} pukul ${entri.waktu}`}>
        <Trash2 aria-hidden="true" />
      </Button>
    </li>
  );
}

export function DaftarCairan({ entri, onHapus }: { entri: readonly IOEntryDTO[]; onHapus: (id: string) => Promise<void> }) {
  const [target, setTarget] = useState<IOEntryDTO | null>(null);

  async function hapus(): Promise<boolean> {
    if (!target) return false;
    try {
      await onHapus(target.id);
      toast.success("Catatan cairan dihapus");
      return true;
    } catch (e) {
      toast.error("Catatan cairan belum terhapus", pesanGalat(e));
      return false;
    }
  }

  return (
    <section aria-label="Catatan hari ini" className="rounded-xl bg-white px-4 py-3 shadow-xs ring-1 ring-slate-200">
      <h3 className="text-sm font-semibold text-slate-900">Catatan hari ini</h3>
      {entri.length === 0 && <p className="py-6 text-center text-xs text-slate-600">Belum ada cairan yang dicatat hari ini.</p>}
      {SHIFT.map((shift) => {
        const milik = entri.filter((e) => e.shift === shift);
        if (milik.length === 0) return null;
        return (
          <div key={shift} className="mt-3">
            <h4 className="text-xs font-medium text-slate-600">Shift {shift}</h4>
            <ul className="divide-y divide-slate-100">
              {milik.map((e) => <BarisCairan key={e.id} entri={e} onHapus={() => setTarget(e)} />)}
            </ul>
          </div>
        );
      })}
      <KonfirmasiHapus
        open={!!target}
        judul="Hapus catatan cairan ini?"
        deskripsi={target && `${labelKategori(target.tipe, target.kategori)} ${mL(target.volume)}, pukul ${target.waktu}. Balans cairan akan dihitung ulang.`}
        onOpenChange={(buka) => !buka && setTarget(null)}
        onHapus={hapus}
      />
    </section>
  );
}
