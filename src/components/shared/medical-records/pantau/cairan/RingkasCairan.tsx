import { useState, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { CairanLembarDTO } from "@/lib/schemas/intensif/cairan";
import { cn } from "@/lib/ui/utils";
import { DialogTarget } from "../../cairan/DialogTarget";
import { mL, selisihMl } from "../../cairan/katalogCairan";
import { simpanTarget } from "../../cairan/useCairan";
import { artiLaju, tulisBelumTercatat, tulisLaju } from "./teksCairan";

function Angka({ judul, ket, perhatian = false, children }: { judul: string; ket?: ReactNode; perhatian?: boolean; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-slate-600">{judul}</dt>
      <dd className={cn("text-[13px] font-semibold text-slate-900", perhatian && "text-amber-900")}>
        {children}
        {ket && <span className="block text-[11px]/snug font-normal text-slate-600">{ket}</span>}
      </dd>
    </div>
  );
}

function Peringatan({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-1.5 text-[11px]/relaxed text-amber-900">
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-700" />
      {children}
    </li>
  );
}

export function RingkasCairan({ kunjunganId, cairan: { hari, laju, target, belumTercatat }, bolehTarget }: { kunjunganId: string; cairan: CairanLembarDTO; bolehTarget: boolean }) {
  const [mengubah, setMengubah] = useState(false);
  const { tercatat, masuk, keluar, iwl, selisih, iwlHari: { dasar } } = hari;
  const ketBalans = tercatat && iwl !== null && `sudah dikurangi IWL ${mL(iwl)}`;
  const batas = target?.restriksiIntake ?? null;
  const lewat = batas !== null && masuk > batas ? masuk - batas : 0;
  const perlu = belumTercatat.length > 0 || lewat > 0 || dasar.beratBadan === null;

  return (
    <section aria-label="Ringkasan cairan hari ini" className="mb-2 rounded-lg px-3 py-2.5 ring-1 ring-slate-200 ring-inset tabular-nums">
      <div className="flex items-start justify-between gap-3">
        <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-2 @2xl:grid-cols-4">
          <Angka judul="Balans cairan" ket={target?.targetBalance == null ? ketBalans : `target ${selisihMl(target.targetBalance)}`}>{tercatat ? selisihMl(selisih) : "Belum dicatat"}</Angka>
          <Angka judul="Masuk" ket={batas !== null && `batas ${mL(batas)}`} perhatian={lewat > 0}>{mL(masuk)}</Angka>
          <Angka judul="Keluar">{mL(keluar)}</Angka>
          <Angka judul="Urine per kg" ket={laju && artiLaju(laju)} perhatian={laju?.kurang}>{laju ? `${tulisLaju(laju)} mL/jam` : "Belum ada"}</Angka>
        </dl>
        {bolehTarget && (
          <Button type="button" variant="ghost" size="xs" className={SENTUH} onClick={() => setMengubah(true)}>{target ? "Ubah batas" : "Tetapkan batas"}</Button>
        )}
      </div>
      {perlu && (
        <ul className="mt-2 space-y-0.5 border-t border-slate-100 pt-2">
          {lewat > 0 && <Peringatan>Cairan masuk melewati batas dokter {mL(lewat)}.</Peringatan>}
          {belumTercatat.map((terapi) => <Peringatan key={terapi.jenis}>{tulisBelumTercatat(terapi)}</Peringatan>)}
          {dasar.beratBadan === null && <Peringatan>Berat badan belum diukur, jadi IWL dan urine per kg belum dihitung.</Peringatan>}
        </ul>
      )}
      {mengubah && <DialogTarget target={target} onSimpan={(isi) => simpanTarget(kunjunganId, isi)} onTutup={() => setMengubah(false)} />}
    </section>
  );
}
