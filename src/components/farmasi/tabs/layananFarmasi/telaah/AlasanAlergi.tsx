import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import type { AlergiObatResep } from "./isianTelaah";

const ALASAN_UMUM = [
  "Sudah dikonfirmasi ke dokter penulis, obat tetap diberikan",
  "Pasien pernah memakai obat ini tanpa reaksi",
  "Tidak ada obat pengganti, pasien diobservasi",
];

export function AlasanAlergi({ id, cocok, nilai, onUbah, galat }: {
  id: string;
  cocok: AlergiObatResep[];
  nilai: string;
  onUbah: (v: string) => void;
  galat: boolean;
}) {
  const [{ namaObat, allergen }] = cocok;
  return (
    <div className="space-y-1.5 rounded-lg bg-rose-50/70 p-3">
      <Label htmlFor={id} className="text-xs text-rose-950">Alasan obat tetap diberikan</Label>
      <p id={`${id}-ket`} className={cn("text-[11px]", galat ? "font-medium text-rose-800" : "text-rose-900")}>
        {galat ? "Isi alasannya, atau kembalikan resep ke dokter." : `Pasien alergi ${allergen}, dan resep ini berisi ${namaObat}.`}
      </p>
      <div className="flex flex-wrap gap-1">
        {ALASAN_UMUM.map((alasan) => (
          <Button
            key={alasan}
            type="button"
            size="xs"
            variant="outline"
            aria-pressed={nilai === alasan}
            onClick={() => onUbah(alasan)}
            className={cn(SENTUH, "h-auto min-h-6 max-w-full shrink bg-white py-1 text-left text-[11px] font-normal whitespace-normal aria-pressed:border-rose-300 aria-pressed:font-medium")}
          >
            {alasan}
          </Button>
        ))}
      </div>
      <Textarea
        id={id}
        required
        value={nilai}
        maxLength={1000}
        onChange={(e) => onUbah(e.target.value)}
        aria-invalid={galat || undefined}
        aria-describedby={`${id}-ket`}
        placeholder="Siapa yang dihubungi dan keputusannya"
        className="min-h-16 bg-white md:text-xs"
      />
    </div>
  );
}
