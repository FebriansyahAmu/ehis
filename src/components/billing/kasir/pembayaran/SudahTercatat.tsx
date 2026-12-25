import { CircleCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { KwitansiContext } from "@/lib/billing/kwitansiContext";
import { fmtRupiah } from "../../invoice/invoiceShared";

export function SudahTercatat({ pembayaran, onLihat }: { pembayaran: KwitansiContext["payment"]; onLihat: () => void }) {
  return (
    <Alert className="border-0 bg-emerald-50 p-3 text-emerald-950 [&>svg]:size-4">
      <CircleCheck aria-hidden="true" />
      <AlertTitle className="text-xs font-semibold">Transaksi tadi sudah tercatat</AlertTitle>
      <AlertDescription className="gap-2 text-xs/relaxed text-current">
        <p className="tabular-nums">
          {pembayaran.kategori} {fmtRupiah(Math.abs(pembayaran.nominal))} lewat {pembayaran.metode}, kwitansi{" "}
          {pembayaran.noKwitansi}. Jawaban server terlambat, jadi tidak perlu dicatat lagi.
        </p>
        <Button type="button" size="xs" onClick={onLihat}>Lihat kwitansi</Button>
      </AlertDescription>
    </Alert>
  );
}
