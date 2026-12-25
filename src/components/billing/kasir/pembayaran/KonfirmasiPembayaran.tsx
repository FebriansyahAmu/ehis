import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { terbilang } from "@/lib/billing/terbilang";
import { cn } from "@/lib/ui/utils";
import { fmtRupiah } from "../../invoice/invoiceShared";
import type { AlurCatat } from "./useAlurCatat";

export function KonfirmasiPembayaran({
  alur: { tahap, kiriman, batal, setuju }, judul, tombol, bahaya = false, pasien, tagihan, akibat,
}: {
  alur: AlurCatat;
  judul: string;
  tombol: string;
  bahaya?: boolean;
  pasien: string;
  tagihan: string;
  akibat: (nominal: number) => string;
}) {
  if (!kiriman) return null;

  const { nominal, metode, bank, noRef } = kiriman;
  const menyimpan = tahap === "menyimpan";
  const rincian = [
    ["Pasien", pasien],
    ["Tagihan", tagihan],
    ["Metode", bank ? `${metode} · ${bank}` : metode],
    ["No. referensi", noRef],
  ].filter(([, isi]) => isi);

  return (
    <AlertDialog open={tahap !== "mengisi"} onOpenChange={(buka) => !buka && !menyimpan && batal()}>
      <AlertDialogContent data-accent={bahaya ? "rose" : "amber"} className="gap-4 p-5 data-[size=default]:sm:max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-sm text-slate-900">{judul}</AlertDialogTitle>
          <AlertDialogDescription asChild className="w-full">
            <div className="flex flex-col gap-3 text-xs/relaxed">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
                {rincian.map(([nama, isi]) => (
                  <div key={nama} className="contents">
                    <dt>{nama}</dt>
                    <dd className="text-right font-medium break-words text-slate-900 tabular-nums">{isi}</dd>
                  </div>
                ))}
              </dl>
              <div className="border-t pt-3 text-right">
                <p className={cn("text-xl font-bold tabular-nums", bahaya ? "text-rose-700" : "text-slate-900")}>{fmtRupiah(nominal)}</p>
                <p>{terbilang(nominal)}</p>
              </div>
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">{akibat(nominal)}</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {tahap === "belumPasti" && (
          <Alert className="border-0 bg-amber-50 p-3 text-amber-950 [&>svg]:size-4">
            <TriangleAlert aria-hidden="true" />
            <AlertTitle className="text-xs font-semibold">Server belum menjawab</AlertTitle>
            <AlertDescription className="text-xs/relaxed text-current">
              Tekan tombolnya sekali lagi. Pembayaran yang ternyata sudah masuk tidak akan tercatat dua kali.
            </AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel size="xs" disabled={menyimpan}>Kembali</AlertDialogCancel>
          <Button size="xs" disabled={menyimpan} onClick={() => void setuju()}>
            {menyimpan && <Spinner aria-hidden="true" className="size-3" />}
            {menyimpan ? "Mencatat…" : tombol}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
