import { BedDouble } from "lucide-react";
import { IkonKelas } from "@/components/shared/bed/KelasChip";
import { labelKelas } from "@/lib/ruangan/jenisRuangan";
import type { BedDitahanDTO } from "@/lib/schemas/disposisi/disposisi";

export function KartuBedDitahan({ bed: { ruanganNama, bedKode, kelas } }: { bed: BedDitahanDTO }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-emerald-50 px-3.5 py-3 ring-1 ring-emerald-200 ring-inset">
      <IkonKelas kelas={kelas} className="size-8 rounded-lg [&>svg]:size-4" />
      <div className="min-w-0 text-xs/relaxed">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold text-slate-900 tabular-nums">
          {ruanganNama}
          <span className="inline-flex items-center gap-1"><BedDouble aria-hidden="true" className="size-3.5 text-emerald-700" />Bed {bedKode}</span>
          <span className="font-normal text-slate-600">{labelKelas(kelas)}</span>
        </p>
        <p className="text-slate-700">Pasien sudah menempati bed ini sejak dari IGD. Sesudah didaftarkan, bednya langsung tercatat di rawat inap dan pasien tidak perlu diterima lagi.</p>
      </div>
    </div>
  );
}
