import Link from "next/link";
import { HandCoins } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { hrefRefund } from "../tagihan/petaTagihan";
import { fmtRupiah } from "./invoiceShared";

export function LebihBayar({ kunjunganId, nominal, bolehKasir }: { kunjunganId: string; nominal: number; bolehKasir: boolean }) {
  if (nominal <= 0) return null;
  return (
    <section aria-label="Kelebihan bayar" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-amber-50 px-4 py-3 text-amber-950">
      <HandCoins aria-hidden="true" className="size-4 shrink-0 text-amber-700" />
      <p className="min-w-0 flex-1 basis-64 text-xs/relaxed">
        <span className="block text-sm font-semibold tabular-nums">Kelebihan bayar {fmtRupiah(nominal)}</span>
        Uang pasien yang dipegang rumah sakit melebihi tagihannya. Kembalikan lewat Kasir.
      </p>
      {bolehKasir && (
        <Button asChild size="xs" variant="outline" className={cn(SENTUH, "bg-white")}>
          <Link href={hrefRefund(kunjunganId)}>Kembalikan uang</Link>
        </Button>
      )}
    </section>
  );
}
