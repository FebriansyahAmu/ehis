import { Check } from "lucide-react";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import type { AtributMedan } from "@/components/shared/Medan";
import type { TesTambahanDTO } from "@/lib/schemas/lab/tambahan";
import { cn } from "@/lib/ui/utils";

const RUPIAH = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

interface Props {
  tes: readonly TesTambahanDTO[];
  terpilih: readonly string[];
  onTukar: (id: string) => void;
  atribut: AtributMedan;
}

export function PilihTes({ tes, terpilih, onTukar, atribut }: Props) {
  return (
    <Command
      label="Cari pemeriksaan"
      filter={(_nilai, cari, kunci = []) => (kunci.join(" ").toLowerCase().includes(cari.trim().toLowerCase()) ? 1 : 0)}
      className={cn("h-auto rounded-lg border", atribut["aria-invalid"] ? "border-rose-300" : "border-slate-200")}
    >
      <CommandInput {...atribut} placeholder="Nama pemeriksaan atau kelompoknya" className="h-9 text-xs" />
      <CommandList className="relative max-h-64 p-1">
        <CommandEmpty className="px-2 py-4 text-center text-xs text-slate-600">
          {tes.length === 0 ? "Semua pemeriksaan sudah ada di order ini." : "Tidak ada pemeriksaan yang cocok."}
        </CommandEmpty>
        {tes.map(({ id, nama, kategori, waktuTunggu, harga, putusan: { izin, sebab } }) => {
          const dipilih = terpilih.includes(id);
          return (
            <CommandItem key={id} value={id} keywords={[nama, kategori]} disabled={izin === "tolak"} onSelect={() => onTukar(id)} className="items-start gap-2 text-xs data-[disabled=true]:opacity-100">
              <span
                aria-hidden="true"
                className={cn("mt-0.5 grid size-3.5 shrink-0 place-items-center rounded-[4px] ring-1 ring-inset", dipilih ? "bg-sky-700 text-white ring-sky-700" : "ring-slate-300", izin === "tolak" && "bg-slate-100")}
              >
                {dipilih && <Check className="size-3 text-current" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block font-medium", izin === "tolak" ? "text-slate-500" : "text-slate-900")}>
                  {nama}
                  {dipilih && <span className="sr-only">, dipilih</span>}
                </span>
                <span className="block text-[11px] text-slate-600">{[kategori, waktuTunggu].filter(Boolean).join(" · ")}</span>
                {sebab && <span className={cn("block text-[11px]", izin === "tolak" ? "text-rose-700" : "text-amber-800")}>{sebab}</span>}
              </span>
              <span className="shrink-0 text-[11px] text-slate-600 tabular-nums">{harga === null ? "Belum bertarif" : RUPIAH.format(harga)}</span>
            </CommandItem>
          );
        })}
      </CommandList>
    </Command>
  );
}
