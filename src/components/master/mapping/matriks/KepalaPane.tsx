import type { RingkasanMatriks } from "@/lib/master/matriks/tampilan";
import { cn } from "@/lib/ui/utils";
import { kapital, useSebutan } from "./sebutan";

export type JenisFokus = "baris" | "ruangan";

interface Props {
  baris: number;
  ruangan: number;
  ringkasan: RingkasanMatriks;
  fokus: JenisFokus | null;
  onFokus: (jenis: JenisFokus) => void;
}

export function KepalaPane({ baris, ruangan, ringkasan, fokus, onFokus }: Props) {
  const sebutan = useSebutan();
  const Ikon = sebutan.ikon;
  return (
    <header className="@container shrink-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex flex-col gap-3 @2xl:flex-row @2xl:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
            <Ikon className="size-4.5" />
          </span>
          <div className="min-w-0">
            <h2 className="m-base font-semibold text-slate-900">{sebutan.judul}</h2>
            <p className="m-xs text-muted-foreground">{sebutan.deskripsi}</p>
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-1.5 @lg:grid-cols-5">
          <Angka label={kapital(sebutan.baris)} nilai={baris} />
          <Angka label={kapital(sebutan.ruangan)} nilai={ruangan} />
          <Angka label="Tautan" nilai={ringkasan.tautan} />
          <Saringan label="Belum dipetakan" nilai={ringkasan.barisKosong.length} aktif={fokus === "baris"} onPilih={() => onFokus("baris")} />
          <Saringan label={`${kapital(sebutan.ruangan)} kosong`} nilai={ringkasan.ruanganKosong.length} aktif={fokus === "ruangan"} onPilih={() => onFokus("ruangan")} />
        </dl>
      </div>
    </header>
  );
}

const UBIN = "flex min-w-24 flex-col-reverse rounded-lg px-2.5 py-1.5 text-left";

function Angka({ label, nilai }: { label: string; nilai: number }) {
  return (
    <div className={cn(UBIN, "bg-slate-50")}>
      <dt className="m-mini text-slate-600">{label}</dt>
      <dd className="m-base font-semibold text-slate-900 tabular-nums">{nilai}</dd>
    </div>
  );
}

function Saringan({ label, nilai, aktif, onPilih }: { label: string; nilai: number; aktif: boolean; onPilih: () => void }) {
  const perhatian = nilai > 0;
  return (
    <div className={cn(UBIN, "relative transition-colors", perhatian ? "bg-amber-50 hover:bg-amber-100/70" : "bg-slate-50", aktif && "ring-2 ring-amber-500 ring-inset")}>
      <dt className={cn("m-mini", perhatian ? "text-amber-900" : "text-slate-600")}>
        <button
          type="button"
          aria-pressed={aktif}
          disabled={!perhatian && !aktif}
          onClick={onPilih}
          className="outline-none before:absolute before:inset-0 before:rounded-lg focus-visible:before:ring-2 focus-visible:before:ring-ring enabled:before:cursor-pointer"
        >
          {label}
        </button>
      </dt>
      <dd className={cn("m-base font-semibold tabular-nums", perhatian ? "text-amber-900" : "text-slate-900")}>{nilai}</dd>
    </div>
  );
}
