import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { LABEL_REAKSI, REAKSI_PUPIL, type ReaksiPupil } from "@/lib/intensif/pantau/isi";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { MedanAngka } from "../ttv/MedanAngka";
import { PilihanChip, type OpsiChip } from "../ttv/PilihanChip";
import type { PropsIsian } from "../ttv/propsIsian";
import { galatAngka, samakanPupilKiri, SISI, type IsianPantau, type Sisi } from "./isianPantau";

const REAKSI: readonly OpsiChip[] = REAKSI_PUPIL.map((r) => ({ nilai: r, label: LABEL_REAKSI[r].label }));

function SatuPupil({ sisi, props }: { sisi: Sisi; props: PropsIsian<IsianPantau> }) {
  const { id, isian, galat, onUbah } = props;
  const [ukuran, reaksi] = [`ukuran${sisi}`, `reaksi${sisi}`] as const;
  return (
    <div role="group" aria-label={`Pupil ${sisi.toLowerCase()}`} className="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-2">
      <MedanAngka
        kunci={kunciMedan(id, ukuran)}
        label={sisi}
        satuan="mm"
        nilai={isian[ukuran]}
        galat={galat[ukuran]}
        galatLangsung={galatAngka(isian, ukuran)}
        onUbah={(nilai) => onUbah({ [ukuran]: nilai })}
      />
      <PilihanChip
        id={kunciMedan(id, `pupil${sisi}`)}
        judul="Reaksi cahaya"
        opsi={REAKSI}
        nilai={isian[reaksi] ?? ""}
        onUbah={(nilai) => onUbah({ [reaksi]: nilai as ReaksiPupil, ...(nilai === "Tidak_Dinilai" && { [ukuran]: "" }) })}
        galat={galat[`pupil${sisi}`]}
      />
    </div>
  );
}

export function PilihanPupil(props: PropsIsian<IsianPantau>) {
  const { isian, onUbah } = props;
  const bisaDisamakan = isian.reaksiKanan !== null && isian.reaksiKiri === null && isian.ukuranKiri === "";
  return (
    <div className="min-w-0">
      <div className="mb-1 flex min-h-6 items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-800">Pupil</span>
        {bisaDisamakan && (
          <Button type="button" variant="ghost" size="xs" onClick={() => onUbah(samakanPupilKiri(isian))} className={SENTUH}>Kiri sama dengan kanan</Button>
        )}
      </div>
      <div className="grid gap-3 @3xl:grid-cols-2">
        {SISI.map((sisi) => <SatuPupil key={sisi} sisi={sisi} props={props} />)}
      </div>
    </div>
  );
}
