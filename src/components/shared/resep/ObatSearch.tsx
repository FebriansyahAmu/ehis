import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/ui/utils";
import { HAM_BADGE, KATEGORI_BADGE, STOK_TEXT, stokLabel, type ObatCatalog } from "./resepShared";

const HURUF_MULAI = 2;
const SARAN_MAKS = 8;

const tanpaSaran = (katalog: readonly ObatCatalog[] | null): string => {
  if (!katalog) return "Daftar obat belum dimuat.";
  return katalog.length === 0 ? "Belum ada obat di formularium. Hubungi Farmasi." : "Tidak ada di formularium.";
};

function cariObat(katalog: readonly ObatCatalog[], teks: string): ObatCatalog[] {
  const cari = teks.trim().toLowerCase();
  return katalog.filter((o) => [o.nama, o.kode].some((n) => n.toLowerCase().includes(cari))).slice(0, SARAN_MAKS);
}

interface Props {
  value: string;
  catalog: readonly ObatCatalog[] | null;
  onSelect: (obat: ObatCatalog) => void;
  onChange?: (teks: string) => void;
  placeholder?: string;
}

export default function ObatSearch({ value, catalog, onSelect, onChange, placeholder = "Nama obat atau kode" }: Props) {
  const [ketikan, setKetikan] = useState<string | null>(null);
  const teks = ketikan ?? value;
  const mencari = ketikan !== null && ketikan.trim().length >= HURUF_MULAI;
  const saran = mencari && catalog ? cariObat(catalog, ketikan) : [];

  return (
    <Command
      shouldFilter={false}
      label="Cari obat"
      className="relative h-auto overflow-visible bg-transparent"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setKetikan(null);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !mencari) return;
        e.stopPropagation();
        setKetikan(null);
      }}
    >
      <div className="rounded-md border border-slate-200 bg-white focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20 [&_[data-slot=command-input-wrapper]]:h-8 [&_[data-slot=command-input-wrapper]]:border-0 [&_[data-slot=command-input-wrapper]]:px-2.5">
        <CommandInput
          value={teks}
          placeholder={placeholder}
          className="h-8 text-xs"
          onValueChange={(baru) => {
            setKetikan(baru);
            onChange?.(baru);
          }}
        />
      </div>
      <CommandList
        hidden={!mencari}
        className="absolute top-full right-0 left-0 z-30 mt-1 max-h-72 rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
      >
        {saran.length === 0 && (
          <p role="status" className="px-2 py-3 text-xs text-slate-600">
            {tanpaSaran(catalog)}
          </p>
        )}
        {saran.map((obat) => (
          <CommandItem
            key={obat.obatId ?? obat.kode}
            value={obat.obatId ?? obat.kode}
            className="gap-3 text-xs"
            onMouseDown={(e) => e.preventDefault()}
            onSelect={() => {
              onSelect(obat);
              setKetikan(null);
            }}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-slate-900">{obat.nama}</span>
              <span className="block truncate text-[11px] text-slate-600">{[obat.kode, `${obat.dosis} ${obat.satuan}`.trim()].filter(Boolean).join(" · ")}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-0.5">
              <span className="flex items-center gap-1">
                {obat.isHAM && <span className={HAM_BADGE}>HAM</span>}
                <Badge className={cn("rounded px-1.5 text-[10px]", KATEGORI_BADGE[obat.kategori])}>{obat.kategori}</Badge>
              </span>
              {obat.stokStatus && <span className={cn("text-[11px] font-medium", STOK_TEXT[obat.stokStatus])}>{stokLabel(obat.stokStatus, obat.stok)}</span>}
            </span>
          </CommandItem>
        ))}
      </CommandList>
    </Command>
  );
}
