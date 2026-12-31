import { useId } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { JudulKelompok, LencanaBatas, TAMPILAN_ARAH } from "@/components/intensif/kriteria/kriteriaUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { tulisBatas } from "@/lib/intensif/kriteria/batas";
import { ARAH, daftarArah, perKelompok, SYARAT_ARAH, type Arah, type IsiKriteria, type Kriteria } from "@/lib/intensif/kriteria/kriteria";
import { MAKS_KRITERIA } from "@/lib/schemas/master/kriteriaIntensif";
import { cn } from "@/lib/ui/utils";

export interface UbahKriteria {
  tambah: (arah: Arah) => void;
  ubah: (arah: Arah, kriteria: Kriteria) => void;
  hapus: (arah: Arah, kriteria: Kriteria) => void;
}

export function DaftarKriteria({ isi, ubah, className }: { isi: IsiKriteria; ubah?: UbahKriteria; className?: string }) {
  return (
    <div className={cn("grid min-w-0 items-start gap-4 @4xl:grid-cols-2", className)}>
      {ARAH.map((arah) => <KartuArah key={arah} arah={arah} daftar={daftarArah(isi, arah)} ubah={ubah} />)}
    </div>
  );
}

function KartuArah({ arah, daftar, ubah }: { arah: Arah; daftar: Kriteria[]; ubah?: UbahKriteria }) {
  const id = useId();
  const { ikon: Ikon, judul, petak, nada } = TAMPILAN_ARAH[arah];
  return (
    <Card className={cn(KARTU, "min-w-0")}>
      <section aria-labelledby={id} className="flex flex-col">
        <header className="flex flex-wrap items-center gap-2 px-4 py-3">
          <span aria-hidden="true" className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", petak)}>
            <Ikon className="size-3.5" />
          </span>
          <h3 id={id} className="text-sm font-semibold">
            {judul} <span className="font-normal text-muted-foreground tabular-nums">{daftar.length}</span>
          </h3>
          <BadgeNada tone={nada}>{SYARAT_ARAH[arah]}</BadgeNada>
          {ubah && (
            <Button type="button" variant="outline" size="xs" disabled={daftar.length >= MAKS_KRITERIA} onClick={() => ubah.tambah(arah)} className={cn(SENTUH, "ml-auto")}>
              <Plus aria-hidden="true" /> Tambah
            </Button>
          )}
        </header>
        {daftar.length === 0 && (
          <p className="border-t border-slate-100 px-4 py-8 text-center text-xs text-muted-foreground">
            {ubah ? "Belum ada kriteria. Tekan Tambah untuk mulai mengisi." : "Belum ada kriteria."}
          </p>
        )}
        {perKelompok(daftar).map(({ kelompok, isi }) => (
          <div key={kelompok} className="border-t border-slate-100 px-4 pt-3 pb-2">
            <JudulKelompok id={`${id}-${kelompok}`} kelompok={kelompok} />
            <ul aria-labelledby={`${id}-${kelompok}`} className="mt-1 divide-y divide-slate-100">
              {isi.map((k) => <BarisKriteria key={k.id} kriteria={k} arah={arah} ubah={ubah} />)}
            </ul>
          </div>
        ))}
      </section>
    </Card>
  );
}

function BarisKriteria({ kriteria, arah, ubah }: { kriteria: Kriteria; arah: Arah; ubah?: UbahKriteria }) {
  const { teks, batas, sumber } = kriteria;
  return (
    <li className="flex items-start gap-2 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-xs/relaxed font-medium text-slate-900">{teks}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <LencanaBatas batas={batas && tulisBatas(batas)} />
          {sumber && <span className="text-[11px] text-muted-foreground">{sumber}</span>}
        </div>
      </div>
      {ubah && (
        <div className="flex shrink-0 gap-0.5">
          <Button type="button" variant="ghost" size="icon-xs" aria-label={`Ubah kriteria ${teks}`} onClick={() => ubah.ubah(arah, kriteria)} className={SENTUH}>
            <Pencil aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon-xs" aria-label={`Hapus kriteria ${teks}`} onClick={() => ubah.hapus(arah, kriteria)} className={cn(SENTUH, "text-slate-500 hover:bg-rose-50 hover:text-rose-700")}>
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      )}
    </li>
  );
}
