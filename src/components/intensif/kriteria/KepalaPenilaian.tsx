import { Catatan } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { IkonKelas } from "@/components/shared/bed/KelasChip";
import { Segmen } from "@/components/shared/landing/Segmen";
import { Card } from "@/components/ui/card";
import { tulisKeputusan } from "@/lib/intensif/jawaban";
import { ARAH, type Arah } from "@/lib/intensif/kriteria/kriteria";
import { LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";
import type { BahanPenilaianDTO, PenilaianIntensifDTO, PenilaianStateDTO } from "@/lib/schemas/intensif/penilaian";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { berkriteria } from "./isianPenilaian";
import { LencanaKriteria } from "./kriteriaUi";

const TITIK: Record<Arah, string> = { Masuk: "bg-sky-500", Keluar: "bg-emerald-500" };

export function KepalaPenilaian({ tempat, kriteria: { status, pengesahan }, riwayat, arah, onArah }: {
  tempat: NonNullable<PenilaianStateDTO["tempat"]>;
  kriteria: BahanPenilaianDTO["kriteria"];
  riwayat: readonly PenilaianIntensifDTO[];
  arah: Arah;
  onArah: (arah: Arah) => void;
}) {
  const terakhir = riwayat.find((p) => p.arah === arah && berkriteria(p));
  return (
    <Card className={cn(KARTU, "gap-3 p-4")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <IkonKelas kelas={tempat.jenis} className="size-8 rounded-lg [&>svg]:size-4" />
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="text-sm font-semibold">Kriteria {LABEL_KELAS[tempat.jenis]}</h2>
            <LencanaKriteria status={status} versi={pengesahan?.versi ?? null} />
          </div>
          <p className="mt-0.5 text-xs text-slate-700">
            {terakhir ? `${tulisKeputusan(terakhir)}. Dinilai ${waktuSingkat(terakhir.dinilaiAt)}.` : `Kriteria ${arah.toLowerCase()} belum dinilai selama pasien di ruangan ini.`}
          </p>
          <p className="text-[11px] text-muted-foreground">{tempat.nama}{pengesahan && `, SK ${pengesahan.nomorSk}`}</p>
        </div>
        <Segmen label="Kriteria yang dinilai" value={arah} onChange={onArah} opsi={ARAH.map((a) => ({ value: a, label: a, dot: TITIK[a] }))} />
      </div>
      {status === "Draf" && <Catatan nada="amber">Kriteria ini masih draf. Penilaian tetap tersimpan, tetapi belum bisa menjadi dasar menahan pasien masuk atau keluar.</Catatan>}
    </Card>
  );
}
