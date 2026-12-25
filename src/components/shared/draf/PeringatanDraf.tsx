import { TriangleAlert } from "lucide-react";
import { useDaftarDraf } from "@/lib/draf/simpananDraf";
import { cn } from "@/lib/ui/utils";

export function PeringatanDraf({ subjek, className }: { subjek: string; className?: string }) {
  const tertahan = useDaftarDraf().filter((d) => d.subjek === subjek).map((d) => d.nama);
  if (tertahan.length === 0) return null;

  return (
    <div role="status" className={cn("flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-[11px]/relaxed text-amber-950 ring-1 ring-amber-200", className)}>
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-700" />
      <p>
        <span className="font-semibold">Belum disimpan: {tertahan.join(", ")}.</span>{" "}
        Simpan dulu, karena rekam medis terkunci sesudah kunjungan diselesaikan.
      </p>
    </div>
  );
}
