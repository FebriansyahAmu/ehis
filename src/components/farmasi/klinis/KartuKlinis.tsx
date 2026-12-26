import { useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { DialogAlasan } from "@/components/shared/DialogAlasan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { BATAS_KLINIS, type CatatanDTO, type LanjutanDTO, type LanjutanKlinisBody } from "@/lib/schemas/farmasi/klinis";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

export interface AlatKartu {
  bolehTulis: boolean;
  bolehHapus: boolean;
  onLanjut: (isi: LanjutanKlinisBody) => Promise<void>;
  onHapus: (alasan: string) => Promise<void>;
  onHapusLanjutan: (lanjutanId: string, alasan: string) => Promise<void>;
}

export type NadaStatus = "perlu" | "selesai" | "bahaya";

const NADA: Record<NadaStatus, string> = {
  perlu: "bg-amber-50 text-amber-900 ring-amber-200",
  selesai: "bg-slate-100 text-slate-700 ring-slate-200",
  bahaya: "bg-rose-50 text-rose-800 ring-rose-200",
};

export function LencanaKlinis({ nada, children }: { nada: NadaStatus; children: ReactNode }) {
  return <span className={cn("inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-medium ring-1 ring-inset", NADA[nada])}>{children}</span>;
}

function TombolHapus({ label, onHapus }: { label: string; onHapus: () => void }) {
  return (
    <Button type="button" variant="ghost" size="icon-xs" className={cn(SENTUH, "text-slate-500 hover:text-rose-700")} aria-label={label} onClick={onHapus}>
      <Trash2 aria-hidden="true" />
    </Button>
  );
}

interface Props {
  catatan: CatatanDTO;
  judul: string;
  lencana: ReactNode;
  alat: AlatKartu;
  aksi: ReactNode;
  tampilLanjutan: (lanjutan: LanjutanDTO) => ReactNode;
  peringatanHapus: string;
  children: ReactNode;
}

export function KartuKlinis({ catatan, judul, lencana, alat, aksi, tampilLanjutan, peringatanHapus, children }: Props) {
  const [hapus, setHapus] = useState<LanjutanDTO | "catatan" | null>(null);
  const { lanjutan } = catatan;

  return (
    <li className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <header className="flex flex-wrap items-start gap-x-2 gap-y-1">
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-semibold break-words text-slate-900">{judul}</h4>
          <p className="text-[11px] text-slate-600">Dicatat {catatan.oleh}, <time dateTime={catatan.pada} className="tabular-nums">{waktuSingkat(catatan.pada)}</time></p>
        </div>
        {lencana}
        {alat.bolehHapus && catatan.milikSaya && lanjutan.length === 0 && <TombolHapus label={`Hapus catatan ${judul}`} onHapus={() => setHapus("catatan")} />}
      </header>
      {children}
      {lanjutan.length > 0 && (
        <ol className="divide-y divide-slate-100 border-t border-slate-100">
          {lanjutan.map((l) => (
            <li key={l.id} className="flex items-start gap-3 py-2.5 last:pb-0">
              <time dateTime={l.waktu} className="w-24 shrink-0 pt-px text-[11px] text-slate-600 tabular-nums">{waktuSingkat(l.waktu)}</time>
              <div className="min-w-0 flex-1 space-y-1 text-xs text-slate-800">
                {tampilLanjutan(l)}
                <p className="text-[11px] text-slate-500">{l.oleh}</p>
              </div>
              {alat.bolehTulis && l.milikSaya && <TombolHapus label={`Hapus tindak lanjut ${waktuSingkat(l.waktu)}`} onHapus={() => setHapus(l)} />}
            </li>
          ))}
        </ol>
      )}
      {alat.bolehTulis && aksi && <div className="flex flex-wrap justify-end gap-2">{aksi}</div>}
      {hapus && (
        <DialogAlasan
          judul={hapus === "catatan" ? "Hapus catatan ini?" : "Hapus tindak lanjut ini?"}
          deskripsi={hapus === "catatan" ? `${judul}. ${peringatanHapus}` : `Ditulis ${waktuSingkat(hapus.waktu)}. Bila ikut tertulis di CPPT, catatan CPPT-nya juga dihapus.`}
          simpan="Hapus"
          maks={BATAS_KLINIS.alasan}
          onKirim={(alasan) => (hapus === "catatan" ? alat.onHapus(alasan) : alat.onHapusLanjutan(hapus.id, alasan))}
          onTutup={() => setHapus(null)}
        />
      )}
    </li>
  );
}
