import { ArrowRightFromLine, CircleDashed, ClipboardCheck, ClipboardList, Clock, Stethoscope, Syringe, TriangleAlert, Wind, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PRIORITAS } from "@/lib/intensif/kriteria/penilaian";
import type { PasienIntensifDTO } from "@/lib/schemas/intensif/papan";
import { fmtDurasi } from "@/lib/time/durasi";
import { cn } from "@/lib/ui/utils";

const NADA = {
  slate: "bg-slate-100 text-slate-800",
  rose: "bg-rose-100 text-rose-900",
  sky: "bg-sky-100 text-sky-900",
  emerald: "bg-emerald-100 text-emerald-900",
  amber: "bg-amber-100 text-amber-900",
};

interface Tanda {
  ikon: LucideIcon;
  nada: keyof typeof NADA;
  teks: string;
  singkat: string;
}

export const TIDAK_TERCATAT: Tanda = { ikon: TriangleAlert, nada: "amber", teks: "Kunjungannya tidak tercatat di ruangan ini", singkat: "Tidak tercatat di sini" };

export function tandaPasien({ pantauan, ventilator, vasoaktif, prioritas, kriteriaBelum, siapKeluar, menungguDokter, pindahKe, belumDiadmisi }: PasienIntensifDTO): Tanda[] {
  const tanda: Tanda[] = [];
  if (pantauan.lewatMenit > 0) {
    const lewat = fmtDurasi(pantauan.lewatMenit);
    tanda.push({ ikon: Clock, nada: "rose", teks: `Pantauan terlambat ${lewat}`, singkat: `Terlambat ${lewat}` });
  }
  if (ventilator) tanda.push({ ikon: Wind, nada: "sky", teks: `Ventilator ${ventilator.invasif ? "invasif" : "noninvasif"}`, singkat: "Ventilator" });
  if (vasoaktif.length > 0) tanda.push({ ikon: Syringe, nada: "sky", teks: vasoaktif.join(", "), singkat: "Vasoaktif" });
  if (prioritas) tanda.push({ ikon: ClipboardCheck, nada: "slate", teks: `Prioritas ${prioritas}: ${PRIORITAS[prioritas].label.toLowerCase()}`, singkat: `Prioritas ${prioritas}` });
  if (kriteriaBelum) tanda.push({ ikon: CircleDashed, nada: "amber", teks: "Kriteria masuk belum diisi", singkat: "Kriteria belum diisi" });
  if (pindahKe) tanda.push({ ikon: ArrowRightFromLine, nada: "emerald", teks: `Siap keluar ke ${pindahKe}`, singkat: "Siap keluar" });
  else if (siapKeluar) tanda.push({ ikon: ArrowRightFromLine, nada: "emerald", teks: "Siap keluar", singkat: "Siap keluar" });
  if (menungguDokter) tanda.push({ ikon: Stethoscope, nada: "amber", teks: "Penilaian menunggu konfirmasi dokter", singkat: "Menunggu dokter" });
  if (belumDiadmisi) tanda.push({ ikon: ClipboardList, nada: "amber", teks: "Belum diadmisi", singkat: "Belum diadmisi" });
  return tanda;
}

export function DeretTanda({ tanda, ringkas = false }: { tanda: readonly Tanda[]; ringkas?: boolean }) {
  if (tanda.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1">
      {tanda.map(({ ikon: Ikon, nada, teks, singkat }) => (
        <li key={teks} className="max-w-full">
          <Badge
            title={ringkas ? teks : undefined}
            className={cn("max-w-full justify-start rounded-md px-1.5 text-left wrap-anywhere whitespace-normal tabular-nums", ringkas ? "text-[10px]" : "text-[11px]", NADA[nada])}
          >
            <Ikon aria-hidden="true" className="shrink-0" />
            {ringkas ? singkat : teks}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
