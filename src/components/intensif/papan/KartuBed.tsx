import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, BedDouble, Clock, Stethoscope, Syringe, Wind, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { alamatRekam } from "@/lib/kunjungan/alamatRekam";
import type { BedIntensifDTO, PasienIntensifDTO } from "@/lib/schemas/intensif/papan";
import { fmtDurasi } from "@/lib/time/durasi";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

const SEBUTAN_BED: Record<Exclude<BedIntensifDTO["status"], "terisi">, string> = {
  kosong: "Kosong",
  dipesan: "Dipesan",
  nonaktif: "Nonaktif",
};

function LabelBed({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-700 tabular-nums">
      <BedDouble aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />
      <span className="truncate">{children}</span>
    </span>
  );
}

function Ukuran({ nama, children }: { nama: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] text-slate-500">{nama}</dt>
      <dd className="text-sm font-semibold text-slate-900 tabular-nums">{children}</dd>
    </div>
  );
}

function Keterangan({ ikon: Ikon, className, children }: { ikon: LucideIcon; className?: string; children: ReactNode }) {
  return (
    <li className={cn("flex items-start gap-1.5", className)}>
      <Ikon aria-hidden="true" className="mt-0.5 size-3 shrink-0 text-slate-400" />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </li>
  );
}

function TandaVital({ ukuran }: { ukuran: PasienIntensifDTO["tandaVital"] }) {
  if (!ukuran) return <p className="rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-600">Tanda vital belum dicatat</p>;
  return (
    <div className="rounded-lg bg-slate-50 px-2.5 py-2">
      <dl className="grid grid-cols-2 gap-2">
        <Ukuran nama="MAP">{ukuran.map === null ? "Belum diukur" : <>{ukuran.map} <span className="text-[11px] font-normal text-slate-500">mmHg</span></>}</Ukuran>
        <Ukuran nama="SpO₂">{ukuran.spo2 > 0 ? `${ukuran.spo2}%` : "Belum diukur"}</Ukuran>
      </dl>
      <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
        Diukur <time dateTime={ukuran.waktu}>{waktuSingkat(ukuran.waktu)}</time>
      </p>
    </div>
  );
}

function PantauanTerlambat({ lewatMenit }: { lewatMenit: number }) {
  if (lewatMenit === 0) return null;
  return (
    <p className="flex items-center gap-1.5 rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-medium text-amber-900 tabular-nums">
      <Clock aria-hidden="true" className="size-3.5 shrink-0" />
      Pantauan terlambat {fmtDurasi(lewatMenit)}
    </p>
  );
}

export function KartuPasien({ bed, pasien }: { bed: string | null; pasien: PasienIntensifDTO }) {
  const { kunjunganId, nama, noRm, gender, usia, dpjpNama, belumDiadmisi, bisaDibuka, hariKe, ventilator, vasoaktif, tandaVital, pantauan, pindahKe } = pasien;
  const idNama = `pasien-${kunjunganId}`;
  return (
    <article
      aria-labelledby={idNama}
      className="relative flex h-full flex-col gap-2.5 rounded-xl bg-white p-3 shadow-xs transition-shadow has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring has-[a:hover]:shadow-md"
    >
      <header className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <LabelBed>{bed ?? "Belum tercatat di bed"}</LabelBed>
          <span className="shrink-0 text-[11px] text-slate-600 tabular-nums">Hari ke-{hariKe}</span>
        </div>
        <div className="min-w-0">
          <h3 id={idNama} className="truncate text-sm font-semibold text-slate-900">
            {bisaDibuka ? (
              <Link href={alamatRekam("Intensif", kunjunganId)} className="outline-none after:absolute after:inset-0 after:rounded-xl">{nama}</Link>
            ) : nama}
          </h3>
          <p className="truncate text-[11px] text-slate-500 tabular-nums">{[noRm, gender, usia].filter(Boolean).join(" · ")}</p>
        </div>
        {(belumDiadmisi || pindahKe) && (
          <div className="flex flex-wrap gap-1">
            {belumDiadmisi && <Badge variant="outline" className="border-slate-300 text-[11px]">Belum diadmisi</Badge>}
            {pindahKe && (
              <Badge variant="outline" className="max-w-full border-slate-300 text-[11px]">
                <ArrowRight aria-hidden="true" />
                <span className="truncate">Siap keluar ke {pindahKe}</span>
              </Badge>
            )}
          </div>
        )}
      </header>

      <TandaVital ukuran={tandaVital} />
      <PantauanTerlambat lewatMenit={pantauan.lewatMenit} />

      <ul className="mt-auto flex flex-col gap-1 text-xs text-slate-700">
        {ventilator && <Keterangan ikon={Wind}>Ventilator {ventilator.invasif ? "invasif" : "noninvasif"}</Keterangan>}
        {vasoaktif.length > 0 && <Keterangan ikon={Syringe}>{vasoaktif.join(", ")}</Keterangan>}
        <Keterangan ikon={Stethoscope}>{dpjpNama ?? "DPJP belum ditetapkan"}</Keterangan>
      </ul>
      {!bisaDibuka && <p className="text-[11px] text-slate-500">Rekam medisnya dibuka petugas IGD atau intensif</p>}
    </article>
  );
}

export function KartuBed({ bed: { kode, status, pasien, atasNama } }: { bed: BedIntensifDTO }) {
  if (pasien) return <KartuPasien bed={kode} pasien={pasien} />;
  return (
    <div className="flex h-full min-h-24 flex-col gap-1 rounded-xl border border-dashed border-slate-300 p-3">
      <LabelBed>{kode}</LabelBed>
      {status === "terisi" ? (
        <p className="text-xs text-slate-700">Ditempati {atasNama}, tetapi kunjungannya tidak tercatat di ruangan ini</p>
      ) : (
        <p className="text-xs text-slate-600">
          {SEBUTAN_BED[status]}
          {atasNama && ` untuk ${atasNama}`}
        </p>
      )}
    </div>
  );
}
