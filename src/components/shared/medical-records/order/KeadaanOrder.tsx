import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import type { LanjutanIsian } from "@/hooks/useIsianDraf";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";

function Pemberitahuan({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div role="alert" className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg px-3 py-2 text-xs ring-1 ring-inset", className)}>
      <CircleAlert size={13} className="shrink-0" aria-hidden="true" />
      {children}
    </div>
  );
}

export function KeadaanOrder({ nama, order: { lanjutan, galat, belumPasti, ulang } }: {
  nama: string;
  order: { lanjutan: LanjutanIsian | null; galat: string | null; belumPasti: boolean; ulang: () => void };
}) {
  return (
    <>
      {lanjutan && <LanjutanDraf pada={lanjutan.pada} judulBuang="Mulai dari awal?" isian={[nama]} onUlang={ulang} />}
      {belumPasti && (
        <Pemberitahuan className="bg-amber-50 text-amber-900 ring-amber-300">
          <p className="min-w-0 flex-1 basis-64">
            Server belum menjawab, jadi belum pasti {nama} ini sudah tersimpan. Periksa riwayat order dulu sebelum mengirim lagi.
          </p>
          <Button type="button" variant="outline" size="xs" onClick={ulang}>Sudah tersimpan, kosongkan</Button>
        </Pemberitahuan>
      )}
      {galat && !belumPasti && (
        <Pemberitahuan className="bg-rose-50 text-rose-800 ring-rose-200">
          <p className="min-w-0 flex-1">{nama} belum terkirim, isinya tetap utuh. {galat}</p>
        </Pemberitahuan>
      )}
    </>
  );
}
