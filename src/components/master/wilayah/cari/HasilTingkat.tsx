import { ChevronRight } from "lucide-react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { WilayahCariDTO } from "@/lib/api/wilayah";
import { uraiCari } from "@/lib/master/wilayah/cari";
import { jenisWilayah, LABEL_TINGKAT } from "@/lib/master/wilayah/jenis";
import { TINGKAT_TERDALAM, type Tingkat } from "@/lib/master/wilayah/kode";
import { angka } from "@/lib/ui/angka";
import { cn } from "@/lib/ui/utils";
import { TeksCocok } from "../TeksCocok";
import { useFokusButir } from "../useFokusButir";

interface Props {
  tingkat: Tingkat;
  kata: string;
  hasil: readonly WilayahCariDTO[];
  jumlah: number;
  dibuka: string;
  onBuka: (kode: string) => void;
  onLihatSemua?: () => void;
}

export function HasilTingkat({ tingkat, kata, hasil, jumlah, dibuka, onBuka, onLihatSemua }: Props) {
  const { perhentian, catatFokus } = useFokusButir(hasil.map(({ kode }) => kode), dibuka);
  if (hasil.length === 0) return null;

  const judul = LABEL_TINGKAT[tingkat];
  const syarat = uraiCari(kata);
  const kataNama = syarat.jenis === "nama" ? syarat.kata : "";
  const kataKode = syarat.jenis === "kode" ? kata : "";
  const terpotong = jumlah > hasil.length;

  return (
    <Card data-daftar="" className={cn(KARTU, "@container")}>
      <div className="flex min-h-10 items-center gap-2 px-4 pt-2">
        <h2 className="text-xs font-semibold">{judul}</h2>
        <span className="text-xs text-muted-foreground tabular-nums">{terpotong ? `${angka(hasil.length)} dari ${angka(jumlah)}` : angka(jumlah)}</span>
        {terpotong && onLihatSemua && (
          <Button variant="secondary" size="xs" onClick={onLihatSemua} className={cn(SENTUH, "ml-auto")}>
            Lihat semua <span className="sr-only">{judul.toLowerCase()}</span>
          </Button>
        )}
      </div>
      <div role="listbox" aria-label={`Hasil ${judul.toLowerCase()}`} onFocus={catatFokus} className="grid gap-x-2 p-2 @3xl:grid-cols-2">
        {hasil.map(({ kode, nama, jalur }) => (
          <button
            key={kode}
            type="button"
            role="option"
            aria-selected={kode === dibuka}
            tabIndex={kode === perhentian ? 0 : -1}
            data-kode={kode}
            onClick={() => onBuka(kode)}
            className="group flex items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors duration-150 outline-none hover:bg-emerald-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700 focus-visible:outline-solid aria-selected:bg-emerald-100/70"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm/snug font-medium wrap-break-word">
                <TeksCocok teks={nama} kata={kataNama} />
              </span>
              <span className="block text-xs/snug wrap-break-word text-muted-foreground empty:hidden">
                {tingkat === TINGKAT_TERDALAM && `${jenisWilayah(kode)} · `}
                {jalur.join(", ")}
              </span>
            </span>
            <span className="shrink-0 text-xs text-slate-600 tabular-nums">
              <TeksCocok teks={kode} kata={kataKode} />
            </span>
            <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
          </button>
        ))}
      </div>
      {terpotong && !onLihatSemua && (
        <p className="px-4 pb-3 text-xs text-muted-foreground">Yang tampil {hasil.length} teratas. Lengkapi namanya atau persempit tempat pencariannya.</p>
      )}
    </Card>
  );
}
