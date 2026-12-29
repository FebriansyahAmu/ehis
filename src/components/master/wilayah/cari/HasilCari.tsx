import type { ReactNode } from "react";
import { SearchX } from "lucide-react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Segmen } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { gantiParamUrl } from "@/hooks/useParamUrl";
import { LABEL_TINGKAT } from "@/lib/master/wilayah/jenis";
import { TINGKAT, type Tingkat } from "@/lib/master/wilayah/kode";
import { angka } from "@/lib/ui/angka";
import { cn } from "@/lib/ui/utils";
import { LINGKUP_SINI, type AlamatWilayah } from "../alamatWilayah";
import type { useCariWilayah } from "../useCariWilayah";
import { HasilTingkat } from "./HasilTingkat";

interface Props {
  alamat: AlamatWilayah;
  namaLingkup: string | null;
  pencarian: ReturnType<typeof useCariWilayah>;
}

const SEMUA = "semua";
const SELURUHNYA = "seluruhnya";

const ubahTingkat = (tingkat: string) => gantiParamUrl({ tingkat: tingkat === SEMUA ? null : tingkat });
const ubahLingkup = (lingkup: string) => gantiParamUrl({ lingkup: lingkup === LINGKUP_SINI ? LINGKUP_SINI : null });

export function HasilCari({ alamat, namaLingkup, pencarian }: Props) {
  const { data, galat, mencari, usang, muat, buka } = pencarian;
  const { tingkat, di } = alamat;
  const jumlah = data?.jumlah ?? {};
  const total = TINGKAT.reduce((n, t) => n + (jumlah[t] ?? 0), 0);
  const opsiTingkat = TINGKAT.filter((t) => jumlah[t] || t === tingkat);
  const tampil = data && !(galat && usang);

  return (
    <section aria-label="Hasil pencarian" aria-busy={mencari} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p role="status" className="mr-auto text-xs text-muted-foreground">
          {data && !usang && (total ? <><b className="font-semibold text-foreground tabular-nums">{angka(total)}</b> wilayah cocok dengan “{data.cari}”</> : "Tidak ada yang cocok")}
        </p>
        {namaLingkup && (
          <Segmen
            label="Cari di"
            value={di ? LINGKUP_SINI : SELURUHNYA}
            onChange={ubahLingkup}
            opsi={[{ value: SELURUHNYA, label: "Seluruh Indonesia" }, { value: LINGKUP_SINI, label: namaLingkup }]}
          />
        )}
        {opsiTingkat.length > 1 && (
          <Segmen
            label="Tingkat wilayah"
            value={tingkat ? String(tingkat) : SEMUA}
            onChange={ubahTingkat}
            opsi={[{ value: SEMUA, label: "Semua" }, ...opsiTingkat.map((t) => ({ value: String(t), label: LABEL_TINGKAT[t], n: jumlah[t] ?? 0 }))]}
          />
        )}
      </div>

      {galat && <GalatSederhana judul="Pencarian belum berhasil" pesan={galat} onUlang={() => void muat()} />}
      {!data && !galat && <KerangkaHasil />}
      {tampil && (
        <div className={cn("flex flex-col gap-3 transition-opacity duration-150", usang && "opacity-60")}>
          {TINGKAT.map((t: Tingkat) => (
            <HasilTingkat
              key={t}
              tingkat={t}
              kata={data.cari}
              hasil={data.hasil.filter((w) => w.level === t)}
              jumlah={jumlah[t] ?? 0}
              dibuka={alamat.kode}
              onBuka={buka}
              onLihatSemua={tingkat ? undefined : () => ubahTingkat(String(t))}
            />
          ))}
          {data.hasil.length === 0 && (total > 0 && tingkat ? <TidakAdaDiTingkat cari={data.cari} tingkat={tingkat} total={total} /> : <TidakKetemu cari={data.cari} namaLingkup={di ? namaLingkup : null} />)}
        </div>
      )}
    </section>
  );
}

function TidakKetemu({ cari, namaLingkup }: { cari: string; namaLingkup: string | null }) {
  return (
    <HasilKosong judul={`“${cari}” tidak ditemukan${namaLingkup ? ` di ${namaLingkup}` : ""}`} saran="Periksa ejaannya, atau cari dengan kode wilayahnya, misalnya 71.73.">
      {namaLingkup && (
        <Button size="xs" onClick={() => ubahLingkup(SELURUHNYA)}>
          Cari di seluruh Indonesia
        </Button>
      )}
    </HasilKosong>
  );
}

function TidakAdaDiTingkat({ cari, tingkat, total }: { cari: string; tingkat: Tingkat; total: number }) {
  return (
    <HasilKosong judul={`“${cari}” tidak ada di tingkat ${LABEL_TINGKAT[tingkat]}`} saran={`Ada ${angka(total)} yang cocok di tingkat lain.`}>
      <Button size="xs" onClick={() => ubahTingkat(SEMUA)}>
        Lihat semua tingkat
      </Button>
    </HasilKosong>
  );
}

function HasilKosong({ judul, saran, children }: { judul: string; saran: string; children: ReactNode }) {
  return (
    <Card className={KARTU}>
      <Empty className="gap-3 p-8 md:p-10">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="mb-0 bg-emerald-50 text-emerald-700">
            <SearchX aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle className="text-sm">{judul}</EmptyTitle>
          <EmptyDescription className="text-xs/relaxed">{saran}</EmptyDescription>
        </EmptyHeader>
        {children && <EmptyContent>{children}</EmptyContent>}
      </Empty>
    </Card>
  );
}

function KerangkaHasil() {
  return (
    <Card aria-hidden="true" className={cn(KARTU, "gap-3 p-4")}>
      {["w-40", "w-72 max-w-full", "w-56", "w-64 max-w-full", "w-48"].map((lebar) => (
        <Skeleton key={lebar} className={cn("h-4", lebar)} />
      ))}
    </Card>
  );
}
