import { Check, Columns3, Lock, Search, Undo2 } from "lucide-react";
import { Segmen, SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { KelompokBaris } from "@/lib/master/matriks/tampilan";
import { cn } from "@/lib/ui/utils";
import { useSebutan } from "./sebutan";
import type { PerubahanTerakhir } from "./useMatriks";

export type TampilanMatriks = "matriks" | "ruangan";

interface Props {
  kata: string;
  onKata: (kata: string) => void;
  kategori: string | null;
  onKategori: (kategori: string | null) => void;
  pilihanKategori: readonly KelompokBaris[];
  jumlahBaris: number;
  tampilan: TampilanMatriks;
  onTampilan: (tampilan: TampilanMatriks) => void;
  kolom: { tampil: number; total: number; terbuka: boolean; onBuka: () => void } | null;
  menyaring: boolean;
  onHapusSaringan: () => void;
  bisaUbah: boolean;
  sibuk: boolean;
  terakhir: PerubahanTerakhir | null;
  onUrungkan: () => void;
}

export function AlatMatriks({
  kata, onKata, kategori, onKategori, pilihanKategori, jumlahBaris, tampilan, onTampilan, kolom, menyaring, onHapusSaringan, bisaUbah, sibuk, terakhir, onUrungkan,
}: Props) {
  const { baris, ruangan, cari } = useSebutan();
  const pilihanTampilan = [
    { value: "matriks", label: "Matriks" },
    { value: "ruangan", label: `Per ${ruangan}` },
  ] satisfies { value: TampilanMatriks; label: string }[];

  return (
    <div className="@container flex shrink-0 flex-col gap-2 border-b border-slate-200 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-60">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-500" />
          <Input
            type="search"
            value={kata}
            onChange={(e) => onKata(e.target.value)}
            placeholder={cari}
            aria-label={`Cari ${baris}`}
            className="h-8 rounded-lg border-0 bg-slate-100 pl-8 m-xs shadow-none focus-visible:bg-white"
          />
        </div>
        <Segmen label="Tampilan" value={tampilan} onChange={onTampilan} opsi={pilihanTampilan} />
        {kolom && (
          <Button type="button" variant="outline" size="xs" aria-expanded={kolom.terbuka} onClick={kolom.onBuka} className={cn(SENTUH, "shadow-none", kolom.terbuka && "bg-slate-100")}>
            <Columns3 aria-hidden="true" />
            Kolom
            <span className="text-slate-600 tabular-nums">
              {kolom.tampil}/{kolom.total}
            </span>
          </Button>
        )}
        <StatusSimpan bisaUbah={bisaUbah} sibuk={sibuk} terakhir={terakhir} onUrungkan={onUrungkan} />
      </div>
      <div className="flex items-center gap-2">
        <div role="group" aria-label={`Kategori ${baris}`} className="flex min-w-0 flex-1 gap-1 overflow-x-auto p-0.5 [scrollbar-width:none] @3xl:flex-wrap">
          <Kategori label="Semua" jumlah={jumlahBaris} aktif={kategori === null} onPilih={() => onKategori(null)} />
          {pilihanKategori.map((k) => (
            <Kategori key={k.kategori} label={k.label} jumlah={k.baris.length} aktif={kategori === k.kategori} onPilih={() => onKategori(k.kategori)} />
          ))}
        </div>
        {menyaring && (
          <Button type="button" variant="ghost" size="xs" onClick={onHapusSaringan} className={cn(SENTUH, "text-emerald-800")}>
            Hapus saringan
          </Button>
        )}
      </div>
    </div>
  );
}

function Kategori({ label, jumlah, aktif, onPilih }: { label: string; jumlah: number; aktif: boolean; onPilih: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      aria-pressed={aktif}
      onClick={onPilih}
      className={cn(SENTUH, "rounded-full px-2.5", aktif ? "bg-emerald-700 text-white hover:bg-emerald-800 hover:text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200")}
    >
      {label}
      <span className={cn("tabular-nums", aktif ? "text-emerald-100" : "text-slate-500")}>{jumlah}</span>
    </Button>
  );
}

function StatusSimpan({ bisaUbah, sibuk, terakhir, onUrungkan }: Pick<Props, "bisaUbah" | "sibuk" | "terakhir" | "onUrungkan">) {
  if (!bisaUbah) {
    return (
      <p className="flex items-center gap-1 text-xs text-muted-foreground">
        <Lock aria-hidden="true" className="size-3" />
        Hanya baca
      </p>
    );
  }
  const keterangan = terakhir ? `${terakhir.jumlah} tautan ${terakhir.boleh ? "ditambahkan" : "dilepas"}` : "Tersimpan otomatis";
  return (
    <div className="flex items-center gap-1">
      <p role="status" className="flex items-center gap-1 text-xs text-slate-600 tabular-nums">
        {sibuk ? <Spinner aria-hidden="true" className="size-3" /> : <Check aria-hidden="true" className="size-3 text-emerald-700" />}
        {sibuk ? "Menyimpan…" : keterangan}
      </p>
      {terakhir?.balik && (
        <Button type="button" variant="ghost" size="xs" onClick={onUrungkan} disabled={sibuk} className={cn(SENTUH, "text-emerald-800")}>
          <Undo2 aria-hidden="true" />
          Urungkan
        </Button>
      )}
    </div>
  );
}
