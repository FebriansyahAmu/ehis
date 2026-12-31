import { LencanaKriteria } from "@/components/intensif/kriteria/kriteriaUi";
import { IkonKelas } from "@/components/shared/bed/KelasChip";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KETERANGAN_INTENSIF, LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";
import type { KriteriaJenisDTO } from "@/lib/schemas/master/kriteriaIntensif";
import { cn } from "@/lib/ui/utils";

export function PilihJenis({ daftar }: { daftar: readonly KriteriaJenisDTO[] }) {
  return (
    <TabsList
      aria-label="Jenis ruangan intensif"
      className="grid w-full grid-cols-2 gap-2 bg-transparent p-0 group-data-[orientation=horizontal]/tabs:h-auto @2xl:grid-cols-3 @5xl:grid-cols-6"
    >
      {daftar.map(({ jenis, jumlahRuangan, berlaku, draf }) => (
        <TabsTrigger
          key={jenis}
          value={jenis}
          title={KETERANGAN_INTENSIF[jenis]}
          className={cn(
            "h-full flex-col items-stretch justify-start gap-2 rounded-xl border-0 bg-card p-3 text-left whitespace-normal ring-1 ring-slate-200/80 ring-inset",
            "hover:bg-slate-50 data-[state=active]:bg-emerald-50/60 data-[state=active]:ring-2 data-[state=active]:ring-emerald-600",
          )}
        >
          <span className="flex items-center gap-2">
            <IkonKelas kelas={jenis} />
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-slate-900">{LABEL_KELAS[jenis]}</span>
              <span className="block text-[11px] font-normal text-slate-600">{jumlahRuangan > 0 ? `${jumlahRuangan} ruangan` : "Tanpa ruangan"}</span>
            </span>
          </span>
          <span className="flex flex-wrap gap-1">
            {berlaku?.pengesahan && <LencanaKriteria status="Berlaku" versi={berlaku.pengesahan.versi} />}
            {draf && <LencanaKriteria status="Draf" versi={null} />}
            {!berlaku && !draf && <span className="py-0.5 text-[11px] font-normal text-slate-500">Belum ada kriteria</span>}
          </span>
        </TabsTrigger>
      ))}
    </TabsList>
  );
}
