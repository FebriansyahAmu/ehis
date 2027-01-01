import { useState } from "react";
import type { IOEntryDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import { SHIFT } from "@/lib/shift/jamShift";
import { BarisCairan } from "./BarisCairan";
import { BatalkanCairan } from "./BatalkanCairan";

export function DaftarCairan({ kunjunganId, entri, bolehBatal }: { kunjunganId: string; entri: readonly IOEntryDTO[]; bolehBatal: boolean }) {
  const [target, setTarget] = useState<IOEntryDTO | null>(null);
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
              {milik.map((e) => <BarisCairan key={e.id} entri={e} onBatalkan={bolehBatal ? setTarget : null} />)}
            </ul>
          </div>
        );
      })}
      {target && <BatalkanCairan kunjunganId={kunjunganId} entri={target} onTutup={() => setTarget(null)} />}
    </section>
  );
}
