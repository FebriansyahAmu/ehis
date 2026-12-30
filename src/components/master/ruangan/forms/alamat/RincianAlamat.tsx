import type { AlamatDTO } from "@/lib/schemas/ruangan";
import { cn } from "@/lib/ui/utils";

const BARIS: { medan: keyof AlamatDTO; label: string; lebar?: boolean }[] = [
  { medan: "jalan", label: "Jalan / nomor", lebar: true },
  { medan: "provinsi", label: "Provinsi" },
  { medan: "kota", label: "Kota / kabupaten" },
  { medan: "kecamatan", label: "Kecamatan" },
  { medan: "kelurahan", label: "Desa / kelurahan" },
  { medan: "kodePos", label: "Kode pos" },
  { medan: "kodeWilayah", label: "Kode wilayah" },
];

export function RincianAlamat({ alamat }: { alamat: AlamatDTO }) {
  return (
    <dl className="grid gap-x-4 gap-y-3 rounded-lg bg-slate-50 px-3.5 py-3 sm:grid-cols-2">
      {BARIS.map(({ medan, label, lebar }) => (
        <div key={medan} className={cn("min-w-0", lebar && "sm:col-span-2")}>
          <dt className="text-[11px] text-slate-600">{label}</dt>
          <dd className={cn("text-xs font-medium wrap-break-word tabular-nums", alamat[medan] ? "text-slate-900" : "text-slate-500")}>
            {alamat[medan] || "Belum diisi"}
          </dd>
        </div>
      ))}
    </dl>
  );
}
