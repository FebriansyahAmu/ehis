import Link from "next/link";
import { HandCoins, Lock, Wallet } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { BillingKunjunganRowDTO } from "@/lib/api/billing/cariTagihan";
import { rp } from "@/lib/billing/rupiah";
import { cn } from "@/lib/ui/utils";
import { NADA_PENJAMIN, STATUS_BAYAR, hrefBayar, hrefRefund, hrefTagihan, penjaminTagihan, tempatRawat } from "./petaTagihan";

const TANGGAL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

const TH = "border-b border-slate-100 px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-muted-foreground";
const SEL = cn(
  "border-b border-slate-100 px-3 py-2.5 align-middle group-last:border-b-0",
  "@max-3xl:border-0 @max-3xl:p-0 @max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:text-xs @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);
const ANGKA = "text-right tabular-nums @max-3xl:text-left";
const BARIS = cn(
  "group relative transition-colors hover:bg-slate-50 has-[a[data-regang]:focus-visible]:bg-emerald-50",
  "@max-3xl:grid @max-3xl:grid-cols-2 @max-3xl:gap-x-3 @max-3xl:gap-y-2.5 @max-3xl:rounded-xl @max-3xl:bg-slate-50 @max-3xl:p-3",
);

function BarisTagihan({ tagihan, bolehBayar }: { tagihan: BillingKunjunganRowDTO; bolehBayar: boolean }) {
  const { kunjunganId, pasien, waktuKunjungan, sisa, lebihBayar } = tagihan;
  const penjamin = penjaminTagihan(tagihan.penjaminTipe);
  const status = STATUS_BAYAR[tagihan.billingStatus];

  return (
    <tr className={BARIS}>
      <th scope="row" className={cn(SEL, "text-left font-normal @max-3xl:col-span-2 @max-3xl:before:hidden")}>
        <Link
          href={hrefTagihan(kunjunganId)}
          data-regang=""
          className="rounded-sm text-sm font-semibold text-slate-900 outline-none after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring"
        >
          {pasien.nama}
        </Link>
        <p className="text-xs text-muted-foreground tabular-nums">
          No. RM {pasien.noRM} · {pasien.gender} · {pasien.age} th
        </p>
      </th>
      <td data-label="Kunjungan" className={cn(SEL, "text-xs tabular-nums")}>
        <p className="text-slate-900">{tagihan.noKunjungan}</p>
        <p className="text-muted-foreground">
          {tempatRawat(tagihan)} · <time dateTime={waktuKunjungan}>{TANGGAL.format(new Date(waktuKunjungan))}</time>
        </p>
      </td>
      <td data-label="Penjamin" className={SEL}>
        <BadgeNada tone={NADA_PENJAMIN[penjamin.tipe]}>{penjamin.nama}</BadgeNada>
      </td>
      <td data-label="Nilai tagihan" className={cn(SEL, ANGKA, "text-xs text-slate-900")}>
        {rp(tagihan.total)}
        {tagihan.dibayar > 0 && <p className="text-muted-foreground">dibayar {rp(tagihan.dibayar)}</p>}
      </td>
      <td data-label="Sisa" className={cn(SEL, ANGKA, "text-sm font-semibold", sisa > 0 ? "text-slate-900" : "text-muted-foreground")}>
        {rp(sisa)}
        {lebihBayar > 0 && <p className="text-xs font-medium text-amber-800">lebih bayar {rp(lebihBayar)}</p>}
      </td>
      <td data-label="Status" className={SEL}>
        <span className="flex flex-wrap items-center gap-1.5">
          <BadgeNada tone={status.nada} titik>
            {status.label}
          </BadgeNada>
          {tagihan.lifecycle === "Final" && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Lock aria-hidden="true" className="size-3" />
              Final
            </span>
          )}
        </span>
      </td>
      {bolehBayar && (
        <td className={cn(SEL, "text-right @max-3xl:text-left @max-3xl:before:hidden")}>
          {sisa > 0 && penjamin.tipe === "umum" && (
            <Button asChild size="xs" variant="outline" className={cn(SENTUH, "z-10 bg-white")}>
              <Link href={hrefBayar(kunjunganId)}>
                <Wallet aria-hidden="true" />
                Bayar<span className="sr-only"> tagihan {pasien.nama}</span>
              </Link>
            </Button>
          )}
          {lebihBayar > 0 && (
            <Button asChild size="xs" variant="outline" className={cn(SENTUH, "z-10 bg-white")}>
              <Link href={hrefRefund(kunjunganId)}>
                <HandCoins aria-hidden="true" />
                Kembalikan<span className="sr-only"> uang {pasien.nama}</span>
              </Link>
            </Button>
          )}
        </td>
      )}
    </tr>
  );
}

export function TabelTagihan({ baris, bolehBayar, judul }: { baris: readonly BillingKunjunganRowDTO[]; bolehBayar: boolean; judul: string }) {
  return (
    <div className="@container">
      <table className="w-full border-collapse @max-3xl:block">
        <caption className="sr-only">{judul}</caption>
        <thead className="@max-3xl:sr-only">
          <tr>
            <th scope="col" className={TH}>Pasien</th>
            <th scope="col" className={TH}>Kunjungan</th>
            <th scope="col" className={TH}>Penjamin</th>
            <th scope="col" className={cn(TH, "text-right")}>Nilai tagihan</th>
            <th scope="col" className={cn(TH, "text-right")}>Sisa</th>
            <th scope="col" className={TH}>Status</th>
            {bolehBayar && (
              <th scope="col" className={TH}>
                <span className="sr-only">Aksi</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">
          {baris.map((tagihan) => (
            <BarisTagihan key={tagihan.kunjunganId} tagihan={tagihan} bolehBayar={bolehBayar} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
