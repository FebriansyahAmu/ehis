import { KolomSaring, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  SARING_STATUS,
  cocokStatus,
  pilihanUnik,
  type Pilihan,
  type SaringPapan,
} from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { SumberAntrean } from "@/lib/schemas/antrean/nilai";
import { cn } from "@/lib/ui/utils";
import { ITEM_SELECT, PEMICU_SELECT, SUMBER_LABEL } from "./boardShared";

const SEMUA = "semua";
const PILIHAN_SUMBER: Pilihan[] = SumberAntrean.options.map((s) => ({ id: s, nama: SUMBER_LABEL[s] }));

interface Props {
  id: string;
  daftar: AntreanDTO[];
  praStatus: AntreanDTO[];
  saring: SaringPapan;
  onUbah: (patch: Partial<SaringPapan>) => void;
}

export function SaringanAntrean({ id, daftar, praStatus, saring, onUbah }: Props) {
  const status = SARING_STATUS.map((s) => ({
    value: s.kunci,
    label: s.label,
    jumlah: praStatus.filter((a) => cocokStatus(a.status, s.kunci)).length,
  }));
  return (
    <>
      <div className="px-4">
        <SegmenFilter label="Saring status antrean" opsi={status} value={saring.status} onChange={(v) => onUbah({ status: v })} />
      </div>
      <div className="flex flex-wrap items-center gap-2 px-4">
        <KolomSaring
          id={`${id}-kata`}
          value={saring.kata}
          onChange={(kata) => onUbah({ kata })}
          label="Cari nomor antrean, nama, atau No. RM"
          placeholder="Cari nomor antrean, nama, atau No. RM"
        />
        <PilihSaring
          label="Saring loket"
          semua="Semua loket"
          pilihan={pilihanUnik(daftar, "loket")}
          nilai={saring.loketId}
          onPilih={(loketId) => onUbah({ loketId })}
          className="sm:w-36"
        />
        <PilihSaring
          label="Saring poli"
          semua="Semua poli"
          pilihan={pilihanUnik(daftar, "poli")}
          nilai={saring.poliId}
          onPilih={(poliId) => onUbah({ poliId })}
          className="sm:w-44"
        />
        <PilihSaring
          label="Saring sumber antrean"
          semua="Semua sumber"
          pilihan={PILIHAN_SUMBER}
          nilai={saring.sumber}
          onPilih={(sumber) => onUbah({ sumber: SumberAntrean.nullable().parse(sumber) })}
          className="sm:w-40"
        />
      </div>
    </>
  );
}

function PilihSaring({
  label,
  semua,
  pilihan,
  nilai,
  onPilih,
  className,
}: {
  label: string;
  semua: string;
  pilihan: Pilihan[];
  nilai: string | null;
  onPilih: (id: string | null) => void;
  className: string;
}) {
  return (
    <Select value={nilai ?? SEMUA} onValueChange={(v) => onPilih(v === SEMUA ? null : v)}>
      <SelectTrigger size="sm" aria-label={label} className={cn(PEMICU_SELECT, "w-full", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="end">
        <SelectItem value={SEMUA} className={ITEM_SELECT}>
          {semua}
        </SelectItem>
        {pilihan.map((p) => (
          <SelectItem key={p.id} value={p.id} className={ITEM_SELECT}>
            {p.nama}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
