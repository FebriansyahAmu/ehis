import { useId } from "react";
import { Moon, Sun, Sunrise } from "lucide-react";
import { TimePicker } from "@/components/shared/inputs/TimePicker";
import { Medan } from "@/components/shared/Medan";
import { SHIFT, galatAturan, lamaShift, lengkapiSelesai, type AturanShift, type Shift } from "@/lib/shift/jamShift";
import type { SectionProps } from "./IdentitasSection";

const IKON: Record<Shift, IconComponent> = { Pagi: Sunrise, Siang: Sun, Malam: Moon };

function teksLama(menit: number): string {
  const sisa = menit % 60;
  return sisa ? `${Math.floor(menit / 60)} jam ${sisa} menit` : `${menit / 60} jam`;
}

export default function ShiftSection({ draft, onPatch }: SectionProps) {
  const uid = useId();
  const aturan: AturanShift = { Pagi: draft.shift.Pagi.mulai, Siang: draft.shift.Siang.mulai, Malam: draft.shift.Malam.mulai };
  const galat = galatAturan(aturan);
  const sah = Object.keys(galat).length === 0;

  return (
    <section aria-labelledby={`${uid}-judul`} className="max-w-2xl space-y-4 p-5">
      <div>
        <h2 id={`${uid}-judul`} className="text-sm font-semibold text-slate-900">Jam mulai shift</h2>
        <p className="mt-1 text-xs/relaxed text-slate-600">
          Dipakai MAR, tanda vital, cairan, implementasi dan evaluasi keperawatan, serah terima, dan bundle HAI. Shift berakhir saat shift
          berikutnya mulai. Shift Malam dihitung pada tanggal mulainya.
        </p>
      </div>
      <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
        {SHIFT.map((shift) => {
          const Ikon = IKON[shift];
          return (
            <li key={shift} className="flex flex-wrap items-start gap-x-6 gap-y-2 px-4 py-3">
              <Medan id={`${uid}-${shift}`} label={`Shift ${shift}`} galat={galat[shift]} className="w-44">
                {({ id }) => (
                  <TimePicker
                    id={id}
                    value={aturan[shift]}
                    onChange={(jam) => onPatch({ shift: lengkapiSelesai({ ...aturan, [shift]: jam }) })}
                  />
                )}
              </Medan>
              <p className="flex items-center gap-1.5 pt-7 text-xs text-slate-600 tabular-nums">
                <Ikon aria-hidden="true" className="size-3.5 text-slate-400" />
                {sah ? `sampai ${draft.shift[shift].selesai}, ${teksLama(lamaShift(aturan, shift))}` : "Lengkapi jam mulai lebih dulu"}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
