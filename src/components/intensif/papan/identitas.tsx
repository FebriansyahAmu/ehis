import Link from "next/link";
import { BedDouble, TriangleAlert } from "lucide-react";
import { KelasChip } from "@/components/shared/bed/KelasChip";
import type { PenghuniIntensif } from "@/lib/intensif/ringkasan";
import { alamatRekam } from "@/lib/kunjungan/alamatRekam";
import { inisial } from "@/lib/pengguna/nama";
import type { IdentitasIntensifDTO, PasienIntensifDTO } from "@/lib/schemas/intensif/papan";
import { cn } from "@/lib/ui/utils";

export const TANPA_DPJP = "DPJP belum ditetapkan";

export const ketIdentitas = ({ noRm, gender, usia }: IdentitasIntensifDTO): string => [noRm, gender, usia].filter(Boolean).join(" · ");

export function Avatar({ nama, className = "bg-primary/10 text-primary" }: { nama: string; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold", className)}>
      {inisial(nama)}
    </span>
  );
}

export function NamaPasien({ pasien: { kunjunganId, nama, bisaDibuka } }: { pasien: PasienIntensifDTO }) {
  if (!bisaDibuka) return nama;
  return (
    <Link
      href={alamatRekam("Intensif", kunjunganId)}
      className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
    >
      {nama}
    </Link>
  );
}

export function LetakBed({ penghuni: { bed, ruangan } }: { penghuni: PenghuniIntensif }) {
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1.5 self-start rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px]">
      <KelasChip kelas={ruangan.jenis} label={ruangan.nama} />
      {bed ? (
        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-slate-900 tabular-nums"><BedDouble aria-hidden="true" className="size-3 text-slate-400" />{bed}</span>
      ) : (
        <span className="inline-flex shrink-0 items-center gap-1 text-amber-800"><TriangleAlert aria-hidden="true" className="size-3" />Belum tercatat di bed</span>
      )}
    </span>
  );
}
