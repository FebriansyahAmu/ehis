import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { nilaiSama } from "@/lib/farmasi/klinis/hasilTerakhir";
import type { HasilTerakhirDTO } from "@/lib/schemas/farmasi/klinis";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

const sebut = ({ asal, nama, nilai, satuan }: HasilTerakhirDTO): string => `${asal}, ${nama} ${nilai}${satuan && satuan !== nama ? ` ${satuan}` : ""}`;

export function TawaranHasil({ hasil, tertulis, sebelumDatang, onPakai }: {
  hasil: HasilTerakhirDTO;
  tertulis: string;
  sebelumDatang: boolean;
  onPakai: (nilai: string) => void;
}) {
  const diisi = tertulis.trim() !== "";
  const sama = diisi && hasil.satuanSama && nilaiSama(hasil.nilai, tertulis);
  const beda = diisi && hasil.satuanSama && !sama;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md px-2.5 py-1.5 text-[11px]/relaxed", beda ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700")}>
      <p aria-live="polite" className="min-w-0 flex-1 basis-48 break-words tabular-nums">
        {beda && <span className="font-medium">Berbeda dari hasil terakhir. </span>}
        {sebut(hasil)}, <time dateTime={hasil.waktu}>{waktuSingkat(hasil.waktu)}</time>
        {sebelumDatang && ", sebelum kunjungan ini"}
        {!hasil.satuanSama && ". Satuannya berbeda, tulis nilainya sendiri"}
      </p>
      {hasil.satuanSama && !sama && (
        <Button type="button" variant="outline" size="xs" aria-label={`Pakai ${sebut(hasil)}`} className={cn(SENTUH, "bg-white")} onClick={() => onPakai(hasil.nilai)}>
          Pakai
        </Button>
      )}
    </div>
  );
}
