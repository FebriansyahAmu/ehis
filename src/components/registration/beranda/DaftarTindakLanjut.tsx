import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { nomorSepTerbit } from "@/lib/kunjungan/belumSelesai";
import { cn } from "@/lib/ui/utils";

const TAMPIL_AWAL = 5;

interface PanelProps {
  ikon: ReactNode;
  judul: ReactNode;
  ket: ReactNode;
  children: ReactNode;
}

export function PanelTindakLanjut({ ikon, judul, ket, children }: PanelProps) {
  const id = useId();
  return (
    <section
      aria-labelledby={`${id}-judul`}
      data-accent="teal"
      className="flex flex-col gap-3 rounded-xl bg-amber-50 p-3.5 text-foreground"
    >
      <div className="flex items-start gap-2.5">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800 [&>svg]:size-4">
          {ikon}
        </span>
        <div className="min-w-0">
          <h2 id={`${id}-judul`} className="text-[13px] font-semibold tabular-nums">{judul}</h2>
          <p className="text-xs/relaxed text-slate-700">{ket}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

interface DaftarProps {
  daftar: KunjunganListItemDTO[];
  rincian: (kunjungan: KunjunganListItemDTO) => (string | null)[];
  aksi?: (kunjungan: KunjunganListItemDTO) => ReactNode;
}

export function DaftarKunjungan({ daftar, rincian, aksi }: DaftarProps) {
  const [semua, setSemua] = useState(false);
  const tampil = semua ? daftar : daftar.slice(0, TAMPIL_AWAL);
  const sisa = daftar.length - tampil.length;

  return (
    <>
      <ul className="flex flex-col divide-y divide-slate-100 rounded-lg bg-white">
        {tampil.map((k) => (
          <li key={k.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
            <div className="min-w-0 flex-1 basis-56">
              <p className="flex items-center gap-1.5 text-xs font-semibold">
                <span className="truncate">{k.pasien.nama}</span>
                {nomorSepTerbit(k) && (
                  <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
                    SEP terbit
                  </span>
                )}
              </p>
              <p className="truncate text-[11px] text-slate-600 tabular-nums">
                {[k.pasien.noRm, ...rincian(k)].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button asChild variant="ghost" size="xs" className={SENTUH}>
                <Link href={`/ehis-registration/pasien/${encodeURIComponent(k.pasien.noRm)}/kunjungan/${k.id}`}>
                  Buka kunjungan<span className="sr-only"> {k.pasien.nama}</span>
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
              {aksi?.(k)}
            </div>
          </li>
        ))}
      </ul>
      {sisa > 0 && (
        <Button variant="ghost" size="xs" className={cn(SENTUH, "self-start")} onClick={() => setSemua(true)}>
          Tampilkan {sisa} lainnya
        </Button>
      )}
    </>
  );
}
