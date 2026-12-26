import Link from "next/link";
import { Phone } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import type { PenerimaBatchDTO } from "@/lib/api/farmasi/lacakBatch";
import { tanggalInstan } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { urlResep } from "../urlResep";
import { sebutAsalBarang, tempatPasien } from "./petaLacak";

const TH = "border-b border-slate-100 px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-muted-foreground";
const SEL = cn(
  "border-b border-slate-100 px-3 py-2.5 align-top text-xs group-last:border-b-0",
  "@max-3xl:border-0 @max-3xl:p-0 @max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);
const BARIS = "group @max-3xl:grid @max-3xl:grid-cols-2 @max-3xl:gap-x-3 @max-3xl:gap-y-2.5 @max-3xl:rounded-xl @max-3xl:bg-slate-50 @max-3xl:p-3";
const TAUTAN = "rounded-sm underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring";

function rentang({ pertama, terakhir }: PenerimaBatchDTO): string {
  const [awal, akhir] = [tanggalInstan(pertama), tanggalInstan(terakhir)];
  return awal === akhir ? awal : `${awal} – ${akhir}`;
}

function BarisPenerima({ penerima: p, satuan }: { penerima: PenerimaBatchDTO; satuan: string }) {
  return (
    <tr className={BARIS}>
      <th scope="row" className={cn(SEL, "text-left font-normal @max-3xl:col-span-2 @max-3xl:before:hidden")}>
        {p.resepId
          ? <Link href={urlResep(p.resepId)} className={cn(TAUTAN, "text-sm font-semibold text-slate-900")}>{p.nama}</Link>
          : <span className="text-sm font-semibold text-slate-900">{p.nama}</span>}
        <p className="text-muted-foreground tabular-nums">No. RM {p.noRM}</p>
      </th>
      <td data-label="Telepon" className={cn(SEL, "tabular-nums")}>
        {p.noHp ? (
          <a href={`tel:${p.noHp.replace(/[^\d+]/g, "")}`} className={cn(TAUTAN, SENTUH, "inline-flex items-center gap-1 text-emerald-800")}>
            <Phone aria-hidden="true" className="size-3 shrink-0" />
            {p.noHp}
          </a>
        ) : <span className="text-amber-800">Belum ada nomor</span>}
      </td>
      <td data-label="Tempat" className={SEL}>
        <p>{tempatPasien(p)}</p>
        {p.dilayani && <BadgeNada tone="amber" titik className="mt-1">Masih dilayani</BadgeNada>}
      </td>
      <td data-label="Diterima" className={cn(SEL, "tabular-nums")}>
        <p className="font-medium text-slate-900">{p.jumlah} {satuan}</p>
        {p.kembali > 0 && <p className="text-muted-foreground">{p.kembali} dikembalikan</p>}
      </td>
      <td data-label="Tanggal" className={cn(SEL, "tabular-nums")}>{rentang(p)}</td>
      <td data-label="Asal" className={SEL}>
        <p>{sebutAsalBarang(p)}</p>
        {p.perkiraan && <p className="text-amber-800">Batch perkiraan</p>}
      </td>
    </tr>
  );
}

export function TabelPenerima({ baris, satuan, judul }: { baris: readonly PenerimaBatchDTO[]; satuan: string; judul: string }) {
  return (
    <div className="@container">
      <table className="w-full border-collapse @max-3xl:block">
        <caption className="sr-only">{judul}</caption>
        <thead className="@max-3xl:sr-only">
          <tr>
            {["Pasien", "Telepon", "Tempat", "Diterima", "Tanggal", "Asal"].map((kolom) => <th key={kolom} scope="col" className={TH}>{kolom}</th>)}
          </tr>
        </thead>
        <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">
          {baris.map((p) => <BarisPenerima key={p.kunjunganId} penerima={p} satuan={satuan} />)}
        </tbody>
      </table>
    </div>
  );
}
