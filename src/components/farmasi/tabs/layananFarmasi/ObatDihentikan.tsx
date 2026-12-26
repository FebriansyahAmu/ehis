import { Ban } from "lucide-react";
import type { ObatDihentikan } from "@/components/farmasi/farmasiShared";
import { waktuSingkat } from "@/lib/time/localTime";

function Daftar({ judul, obat }: { judul: string; obat: ObatDihentikan[] }) {
  return obat.length > 0 && (
    <div>
      <p className="font-semibold">{judul}</p>
      <ul>
        {obat.map(({ id, namaObat, pada, oleh, alasan }) => (
          <li key={id} className="tabular-nums">{namaObat}, dihentikan {oleh} {waktuSingkat(pada)} ({alasan})</li>
        ))}
      </ul>
    </div>
  );
}

export function PeringatanDihentikan({ obat }: { obat: ObatDihentikan[] }) {
  if (obat.length === 0) return null;
  return (
    <div role="status" className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs/relaxed text-amber-950">
      <Ban aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <div className="min-w-0 space-y-1.5">
        <Daftar judul="Dihentikan dokter sebelum diserahkan, jangan disiapkan" obat={obat.filter((o) => o.sebelumSerah)} />
        <Daftar judul="Dihentikan dokter sesudah diserahkan, sisanya perlu dikembalikan ke Farmasi" obat={obat.filter((o) => !o.sebelumSerah)} />
      </div>
    </div>
  );
}
