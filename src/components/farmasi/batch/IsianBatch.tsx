import { Plus, Trash2 } from "lucide-react";
import { InputAngka, MEDAN_INPUT } from "@/components/inventory/barang/InputAngka";
import InputTanggal from "@/components/inventory/pengiriman/InputTanggal";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { PeringatanBatch } from "@/components/shared/batch/PeringatanBatch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { bedaBatch, type BedaBatch } from "@/lib/inventory/bagiBatch";
import { cn } from "@/lib/ui/utils";
import { barisBaru, type BarisBatch } from "./barisBatch";

export const idBatch = (id: string) => `${id}-0-no`;

export function IsianBatch({ id, namaObat, satuan, perlu, baris, stok, onUbah, galat }: {
  id: string;
  namaObat: string;
  satuan: string;
  perlu: number;
  baris: BarisBatch[];
  stok: readonly BedaBatch[];
  onUbah: (baris: BarisBatch[]) => void;
  galat: string | null;
}) {
  const ubah = (i: number, isi: Partial<BarisBatch>) => onUbah(baris.map((b, j) => (j === i ? { ...b, ...isi } : b)));

  return (
    <fieldset aria-describedby={`${id}-ket`} className="@container min-w-0">
      <legend className="text-xs font-medium text-slate-900">Batch {namaObat}</legend>
      <p id={`${id}-ket`} className={cn("mt-0.5 text-[11px]", galat ? "font-medium text-rose-700" : "text-slate-600")}>
        {galat ?? `Salin dari kemasan yang diserahkan, seluruhnya ${perlu} ${satuan}`}
      </p>
      <ul className="mt-2 space-y-2">
        {baris.map((b, i) => (
          <li key={i} className="grid items-start gap-2 @md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_8.5rem_auto]">
            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor={`${id}-${i}-no`} className="text-[11px] font-medium text-muted-foreground">Nomor batch</label>
              <span className="-mt-1 text-[10.5px] text-muted-foreground">tulisan LOT atau BATCH</span>
              <Input
                id={`${id}-${i}-no`}
                value={b.batchNo}
                maxLength={60}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={galat && !b.batchNo.trim() ? true : undefined}
                onChange={(e) => ubah(i, { batchNo: e.target.value.toUpperCase() })}
                className={cn(MEDAN_INPUT, "tabular-nums")}
              />
            </div>
            <InputTanggal
              id={`${id}-${i}-ed`}
              label="Kedaluwarsa"
              petunjuk="06/2027 atau 30/06/2027"
              bolehBulan
              value={b.kedaluwarsa}
              onChange={(kedaluwarsa) => ubah(i, { kedaluwarsa })}
            />
            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor={`${id}-${i}-jumlah`} className="text-[11px] font-medium text-muted-foreground">Jumlah</label>
              <span className="-mt-1 text-[10.5px] text-muted-foreground">{satuan}</span>
              <InputAngka id={`${id}-${i}-jumlah`} label={`jumlah batch ke-${i + 1}`} min={1} value={b.jumlah} onChange={(jumlah) => ubah(i, { jumlah })} />
            </div>
            {baris.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Hapus batch ke-${i + 1} ${namaObat}`}
                onClick={() => onUbah(baris.filter((_, j) => j !== i))}
                className={cn(SENTUH, "text-slate-600 @md:mt-9")}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            )}
            <PeringatanBatch beda={bedaBatch(stok, b)} className="@md:col-span-full" />
          </li>
        ))}
      </ul>
      <Button type="button" variant="ghost" size="xs" onClick={() => onUbah([...baris, barisBaru(baris, perlu)])} className={cn(SENTUH, "mt-1.5 text-slate-700")}>
        <Plus aria-hidden="true" />Batch lain
      </Button>
    </fieldset>
  );
}
