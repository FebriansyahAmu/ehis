import { useState, type Ref } from "react";
import { ChevronLeft, Search } from "lucide-react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { LABEL_TINGKAT } from "@/lib/master/wilayah/jenis";
import { indukKode, tingkatKode, TINGKAT, TINGKAT_TERDALAM } from "@/lib/master/wilayah/kode";
import { angka } from "@/lib/ui/angka";
import { cn } from "@/lib/ui/utils";
import type { KolomWilayah } from "../useJelajahWilayah";
import { DaftarWilayah } from "./DaftarWilayah";

interface Props {
  ref?: Ref<HTMLElement>;
  kolom: KolomWilayah;
  namaInduk: string;
  namaKembali: string;
  terpilih: string;
  dibuka: string;
  jalurRs: readonly string[];
  jarak: number;
  onBuka: (kode: string) => void;
  onUlang: () => void;
}

const TAMPIL_MENURUT_JARAK = ["flex", "hidden @2xl:flex", "hidden @4xl:flex", "hidden @5xl:flex"];
const PERLU_SARINGAN = 12;
const BARIS_KERANGKA = 12;

export function KolomTingkat({ ref, kolom, namaInduk, namaKembali, terpilih, dibuka, jalurRs, jarak, onBuka, onUlang }: Props) {
  const { induk, data, galat } = kolom;
  const [saringan, setSaringan] = useState("");
  const terdalam = jarak === 0;
  const tingkat = TINGKAT[tingkatKode(induk)];
  const judul = LABEL_TINGKAT[tingkat];
  const anak = data?.anak ?? [];
  const kata = terdalam ? saringan.trim().toLowerCase() : "";
  const daftar = kata ? anak.filter((w) => w.nama.toLowerCase().includes(kata) || w.kode.endsWith(kata)) : anak;

  function pilih(kode: string) {
    if (tingkat < TINGKAT_TERDALAM) setSaringan("");
    onBuka(kode);
  }

  return (
    <section
      ref={ref}
      data-daftar=""
      tabIndex={-1}
      aria-label={`${judul} di ${namaInduk}`}
      aria-busy={!data && !galat}
      className={cn(
        TAMPIL_MENURUT_JARAK[jarak],
        "min-w-0 flex-col border-slate-200/80 outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset not-first:@2xl:border-l",
        terdalam ? "flex-1 animate-in duration-200 fade-in motion-reduce:animate-none" : "w-56 shrink-0 bg-slate-50/70 @6xl:w-60",
      )}
    >
      <div className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-slate-200/80 px-3 py-2">
        {terdalam && induk && (
          <Button variant="secondary" size="xs" onClick={() => onBuka(indukKode(induk))} className={cn(SENTUH, "@2xl:hidden")}>
            <ChevronLeft aria-hidden="true" />
            <span className="sr-only">Kembali ke </span>
            {namaKembali}
          </Button>
        )}
        <h3 className="flex-1 text-xs font-semibold whitespace-nowrap">
          {judul} {data && <span className="font-normal text-muted-foreground tabular-nums">{angka(anak.length)}</span>}
        </h3>
        {terdalam && anak.length > PERLU_SARINGAN && (
          <div className="relative w-full @xs:w-44">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={saringan}
              onChange={(e) => setSaringan(e.target.value)}
              aria-label={`Saring ${judul.toLowerCase()} di ${namaInduk}`}
              placeholder="Saring daftar ini"
              autoComplete="off"
              spellCheck={false}
              className="h-7 rounded-md border-0 bg-slate-100 pl-7 text-xs shadow-none pointer-coarse:h-9 md:text-xs"
            />
          </div>
        )}
      </div>
      {galat && (
        <div className="p-3">
          <GalatSederhana judul="Daftar belum bisa dimuat" pesan={galat} onUlang={onUlang} />
        </div>
      )}
      {!data && !galat && <KerangkaDaftar />}
      {data && daftar.length > 0 && (
        <DaftarWilayah
          label={`${judul} di ${namaInduk}`}
          daftar={daftar}
          terpilih={terpilih}
          dibuka={dibuka}
          jalurRs={jalurRs}
          terdalam={terdalam}
          onPilih={pilih}
        />
      )}
      {data && daftar.length === 0 && (
        <p role="status" className="p-4 text-xs text-muted-foreground">
          {kata ? `Tidak ada yang cocok dengan “${saringan.trim()}” di ${namaInduk}.` : `Belum ada data di bawah ${namaInduk}.`}
        </p>
      )}
    </section>
  );
}

function KerangkaDaftar() {
  return (
    <div aria-hidden="true" className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-x-3 gap-y-2.5 p-4">
      {Array.from({ length: BARIS_KERANGKA }, (_, i) => (
        <Skeleton key={i} className="h-4" />
      ))}
    </div>
  );
}
