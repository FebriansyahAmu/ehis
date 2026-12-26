import { TriangleAlert } from "lucide-react";
import { efekObat } from "@/lib/farmasi/klinis/riwayatEfek";
import type { EfekSampingObatDTO } from "@/lib/schemas/farmasi/klinis";
import { tanggalInstan } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

const kotak = (serius: boolean) =>
  cn("flex items-start gap-2 rounded-lg px-3 py-2 text-[11px]/relaxed ring-1 ring-inset", serius ? "bg-rose-50 text-rose-900 ring-rose-200" : "bg-amber-50 text-amber-900 ring-amber-200");

const tulisGejala = ({ gejala, serius }: EfekSampingObatDTO): string => `${gejala.join(", ")}${serius ? " (serius)" : ""}`;

export function DaftarEfekSamping({ riwayat }: { riwayat: readonly EfekSampingObatDTO[] }) {
  if (riwayat.length === 0) return null;
  return (
    <div className={kotak(riwayat.some((e) => e.serius))}>
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">Efek samping obat yang pernah tercatat</p>
        <ul>
          {riwayat.map((efek) => (
            <li key={`${efek.id}-${efek.obat}`} className="break-words">
              <span className="font-medium">{efek.obat}</span>: {tulisGejala(efek)}, <time dateTime={efek.waktu} className="tabular-nums">{tanggalInstan(efek.waktu)}</time>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function PeringatanEfekSamping({ namaObat, riwayat }: { namaObat: string; riwayat: readonly EfekSampingObatDTO[] }) {
  const cocok = namaObat ? efekObat({ nama: namaObat }, riwayat) : [];
  if (cocok.length === 0) return null;
  return (
    <ul className={cn(kotak(cocok.some(({ efek }) => efek.serius)), "mt-1.5 flex-col gap-0.5")}>
      {cocok.map(({ efek, dasar }) => (
        <li key={`${efek.id}-${efek.obat}`} className="break-words">
          <span className="font-semibold">Pernah menimbulkan efek samping:</span> {tulisGejala(efek)} sesudah {efek.obat}{dasar === "golongan" && ", obat segolongan"}, <time dateTime={efek.waktu} className="tabular-nums">{tanggalInstan(efek.waktu)}</time>. Pertimbangkan obat lain.
        </li>
      ))}
    </ul>
  );
}
