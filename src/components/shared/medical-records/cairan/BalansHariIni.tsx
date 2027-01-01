import { useState } from "react";
import { Pencil } from "lucide-react";
import { SENTUH, Segmen } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { BalansHari } from "@/lib/cairan/balans";
import type { IOTargetDTO, IOTargetInput } from "@/lib/schemas/intakeOutput/intakeOutput";
import { SHIFT, type Shift } from "@/lib/shift/jamShift";
import { cn } from "@/lib/ui/utils";
import { DialogIwl } from "./DialogIwl";
import { DialogTarget } from "./DialogTarget";
import { TandaBalans } from "./TandaBalans";
import { mL, selisihMl, tulisIwl } from "./katalogCairan";

type Lingkup = Shift | "Hari ini";

function BatasMasuk({ masuk, batas }: { masuk: number; batas: number }) {
  const persen = Math.round((masuk / batas) * 100);
  const lewat = masuk > batas;
  return (
    <div className="mt-2">
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={cn("h-full rounded-full", lewat ? "bg-rose-600" : persen >= 80 ? "bg-amber-500" : "bg-sky-600")} style={{ width: `${Math.min(persen, 100)}%` }} />
      </div>
      <p className={cn("mt-1 text-[11px]", lewat ? "font-medium text-rose-700" : "text-slate-600")}>
        {lewat ? `Lewat batas ${mL(masuk - batas)}` : `Masuk ${mL(masuk)}, sisa ${mL(batas - masuk)}`}
      </p>
    </div>
  );
}

function sumberIwl({ dasar, manual }: BalansHari["iwlHari"]): string {
  if (manual) return `Diisi ${manual.pencatat}`;
  if (dasar.beratBadan === null) return "Berat badan belum diukur. Catat bersama tanda vitalnya, atau isi IWL sendiri";
  return `Berat ${dasar.beratBadan.toLocaleString("id-ID")} kg, ${dasar.suhu === null ? "suhu belum diukur" : `suhu ${dasar.suhu.toLocaleString("id-ID")} °C`}`;
}

interface Props {
  hari: BalansHari;
  target: IOTargetDTO | null;
  onIwl: ((volume: number | null) => Promise<unknown>) | null;
  onTarget: ((target: IOTargetInput) => Promise<unknown>) | null;
}

export function BalansHariIni({ hari, target, onIwl, onTarget }: Props) {
  const [lingkup, setLingkup] = useState<Lingkup>("Hari ini");
  const [dialog, setDialog] = useState<"iwl" | "target" | null>(null);
  const balans = lingkup === "Hari ini" ? hari : hari.perShift[lingkup];
  const { iwlHari } = hari;
  const tutup = () => setDialog(null);

  return (
    <aside aria-label="Balans cairan" className="space-y-3 @4xl:sticky @4xl:top-4">
      <section className="rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Balans cairan</h3>
          <Segmen<Lingkup> label="Rentang balans" value={lingkup} onChange={setLingkup} opsi={(["Hari ini", ...SHIFT] as const).map((value) => ({ value, label: value }))} />
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-2xl font-semibold text-slate-900 tabular-nums">{hari.tercatat ? selisihMl(balans.selisih) : "Belum dicatat"}</span>
          {hari.tercatat && <TandaBalans selisih={balans.selisih} />}
        </p>
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1.5 text-xs">
          <dt className="text-slate-600">Masuk</dt>
          <dd className="text-right font-medium text-slate-900 tabular-nums">{mL(balans.masuk)}</dd>
          <dt className="text-slate-600">Keluar</dt>
          <dd className="text-right font-medium text-slate-900 tabular-nums">{mL(balans.keluar)}</dd>
          <dt className="text-slate-600">IWL sampai sekarang</dt>
          <dd className="text-right font-medium text-slate-900 tabular-nums">{tulisIwl(balans.iwl)}</dd>
        </dl>
        {hari.tercatat && balans.iwl === null && <p className="mt-2 text-[11px] text-amber-800">Balans ini belum dikurangi IWL.</p>}
      </section>

      <section className="rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">IWL per 24 jam</h3>
          {onIwl && <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setDialog("iwl")}><Pencil aria-hidden="true" />Ubah IWL</Button>}
        </div>
        <p className="mt-1 text-sm font-medium text-slate-900 tabular-nums">{tulisIwl(iwlHari.harian)}</p>
        <p className={cn("mt-0.5 text-[11px]", iwlHari.harian === null ? "text-amber-800" : "text-slate-600")}>{sumberIwl(iwlHari)}</p>
      </section>

      <section className="rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Batas dan target</h3>
          {onTarget && <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setDialog("target")}><Pencil aria-hidden="true" />{target ? "Ubah" : "Tetapkan"}</Button>}
        </div>
        {!target && <p className="mt-1 text-xs text-slate-600">Belum ditetapkan dokter.</p>}
        {target && (
          <>
            <dl className="mt-2 grid grid-cols-[1fr_auto] gap-y-1.5 text-xs">
              <dt className="text-slate-600">Batas cairan masuk</dt>
              <dd className="text-right font-medium text-slate-900 tabular-nums">{target.restriksiIntake === null ? "Tidak dibatasi" : mL(target.restriksiIntake)}</dd>
              <dt className="text-slate-600">Target balans</dt>
              <dd className="text-right font-medium text-slate-900 tabular-nums">{target.targetBalance === null ? "Tidak ditentukan" : selisihMl(target.targetBalance)}</dd>
            </dl>
            {!!target.restriksiIntake && <BatasMasuk masuk={hari.masuk} batas={target.restriksiIntake} />}
            {target.catatan && <p className="mt-2 text-xs/relaxed text-slate-900">{target.catatan}</p>}
            <p className="mt-2 text-[11px] text-slate-600">{target.updatedBy}</p>
          </>
        )}
      </section>

      {dialog === "iwl" && onIwl && <DialogIwl iwl={iwlHari} onSimpan={onIwl} onTutup={tutup} />}
      {dialog === "target" && onTarget && <DialogTarget target={target} onSimpan={onTarget} onTutup={tutup} />}
    </aside>
  );
}
