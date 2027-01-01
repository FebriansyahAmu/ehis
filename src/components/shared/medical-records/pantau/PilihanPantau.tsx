import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const KOSONG = "kosong";

export function PilihanPantau<T extends string>({ kunci, label, opsi, nilai, galat, onUbah }: {
  kunci: string;
  label: string;
  opsi: readonly { nilai: T; label: string }[];
  nilai: T | null;
  galat?: string;
  onUbah: (nilai: T | null) => void;
}) {
  return (
    <div data-medan={kunci} className="min-w-0">
      <div className="mb-1 flex min-h-6 items-center"><Label htmlFor={kunci} className="text-xs text-slate-800">{label}</Label></div>
      <Select value={nilai ?? ""} onValueChange={(baru) => onUbah(baru === KOSONG ? null : (baru as T))}>
        <SelectTrigger id={kunci} size="sm" aria-invalid={galat ? true : undefined} aria-describedby={galat ? `${kunci}-ket` : undefined} className="w-full min-w-0 bg-white px-2.5 text-xs">
          <SelectValue placeholder="Pilih" />
        </SelectTrigger>
        <SelectContent>
          {nilai && <SelectItem value={KOSONG} className="text-xs text-slate-600">Kosongkan</SelectItem>}
          {opsi.map((satu) => <SelectItem key={satu.nilai} value={satu.nilai} className="text-xs">{satu.label}</SelectItem>)}
        </SelectContent>
      </Select>
      {galat && <p id={`${kunci}-ket`} className="mt-1 text-[11px] text-rose-700">{galat}</p>}
    </div>
  );
}
