import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { cn } from "@/lib/ui/utils";
import { fmtDurasi, nadaTunggu } from "../board/boardShared";

export const BARIS_TAUTAN =
  "group flex-nowrap gap-3 rounded-xl px-2 py-2 hover:bg-slate-50 focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-emerald-600";

export function sebutNomor(nomor: readonly string[], maks = 3): string {
  const sisa = nomor.length - maks;
  return sisa > 0
    ? `${nomor.slice(0, maks).join(", ")} dan ${sisa} lainnya`
    : new Intl.ListFormat("id-ID").format(nomor);
}

export function JumlahMenunggu({ n }: { n: number }) {
  return (
    <p className={cn("text-[11px] tabular-nums", n === 0 && "text-muted-foreground")}>
      <span className={cn("text-sm", n > 0 && "font-semibold")}>{n}</span> menunggu
    </p>
  );
}

export function LamaTunggu({ menit }: { menit: number }) {
  const nada = nadaTunggu(menit);
  const teks = (
    <>
      <span className="sr-only">paling lama </span>
      {fmtDurasi(menit)}
    </>
  );
  return nada === "slate" ? (
    <span className="text-[11px] text-muted-foreground tabular-nums">{teks}</span>
  ) : (
    <BadgeNada tone={nada} className="tabular-nums">
      {teks}
    </BadgeNada>
  );
}
