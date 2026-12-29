import { Fragment } from "react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { jenisWilayah, LABEL_TINGKAT } from "@/lib/master/wilayah/jenis";
import { jalurKode, TINGKAT } from "@/lib/master/wilayah/kode";
import type { JumlahTingkat } from "@/lib/schemas/master/wilayah";
import { angka } from "@/lib/ui/angka";
import { cn } from "@/lib/ui/utils";

interface Props {
  kode: string;
  nama: readonly string[];
  jumlah: JumlahTingkat | null;
  gagal: boolean;
  onBuka: (kode: string) => void;
}

const TINGKAT_KOTA = 2;

export function KartuWilayah({ kode, nama, jumlah, gagal, onBuka }: Props) {
  const jalur = jalurKode(kode);
  const rincian = TINGKAT.filter((t) => t > jalur.length);
  return (
    <Card className={cn(KARTU, "@container shrink-0 bg-emerald-800 text-white")}>
      <section aria-label="Wilayah yang dibuka" className="flex flex-col gap-3 p-4 @3xl:min-h-24 @3xl:flex-row @3xl:items-center @3xl:gap-6">
        <div className="min-w-0 flex-1">
          {kode ? <JalurWilayah jalur={jalur.slice(0, -1)} nama={nama} onBuka={onBuka} /> : <p className="text-xs text-emerald-100">Seluruh wilayah</p>}
          <h2 className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-lg/tight font-semibold text-balance">
            {nama.at(-1) ?? "Indonesia"}
            {kode && jalur.length !== TINGKAT_KOTA && (
              <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[11px]/4 font-medium text-emerald-50">{jenisWilayah(kode)}</span>
            )}
          </h2>
        </div>
        {kode && (
          <dl className="flex flex-wrap gap-2">
            <Kode label="Kode" nilai={kode} />
            <Kode label="Kode SATUSEHAT" nilai={kode.replaceAll(".", "")} />
          </dl>
        )}
        {rincian.length > 0 && (
          <dl className="grid auto-cols-fr grid-flow-col gap-2">
            {rincian.map((t) => (
              <div key={t} className="flex min-w-0 flex-col-reverse justify-end rounded-lg bg-white/10 px-2.5 py-2 @3xl:min-w-24">
                <dt className="text-[11px]/tight wrap-break-word text-emerald-100">{LABEL_TINGKAT[t]}</dt>
                <dd className="text-base/tight font-semibold tabular-nums">
                  {jumlah && angka(jumlah[t] ?? 0)}
                  {!jumlah && (gagal ? "–" : <Skeleton className="my-0.5 h-4 w-10 bg-white/25" />)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </Card>
  );
}

function JalurWilayah({ jalur, nama, onBuka }: { jalur: readonly string[] } & Pick<Props, "nama" | "onBuka">) {
  return (
    <Breadcrumb aria-label="Jalur wilayah">
      <BreadcrumbList className="gap-1 text-xs text-emerald-100 sm:gap-1">
        {["", ...jalur].map((kode, i) => (
          <Fragment key={kode}>
            {i > 0 && <BreadcrumbSeparator className="text-emerald-300" />}
            <BreadcrumbItem>
              <button
                type="button"
                onClick={() => onBuka(kode)}
                className={cn(SENTUH, "rounded-sm text-left underline-offset-2 outline-none hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white focus-visible:outline-solid")}
              >
                {i === 0 ? "Indonesia" : nama[i - 1]}
              </button>
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

function Kode({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg bg-white py-1.5 pr-1 pl-2.5 text-slate-900">
      <div>
        <dt className="text-[10px]/tight text-slate-600">{label}</dt>
        <dd className="text-sm/tight font-semibold tabular-nums">{nilai}</dd>
      </div>
      <CopyValueButton value={nilai} label={label.toLowerCase()} />
    </div>
  );
}
