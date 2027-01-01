import Link from "next/link";
import { CalendarDays, DoorOpen, Stethoscope } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { PenghuniIntensif } from "@/lib/intensif/ringkasan";
import { alamatKeluarIntensif } from "@/lib/kunjungan/alamatRekam";
import type { PasienIntensifDTO } from "@/lib/schemas/intensif/papan";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { Avatar, ketIdentitas, LetakBed, NamaPasien, TANPA_DPJP } from "./identitas";
import { DeretTanda, tandaPasien } from "./TandaPasien";
import { NilaiUkuran, UKURAN } from "./ukuran";

function TandaVital({ ukuran }: { ukuran: PasienIntensifDTO["tandaVital"] }) {
  if (!ukuran) return <p className="rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-600">Tanda vital belum dicatat</p>;
  return (
    <div className="rounded-lg bg-slate-50 px-2.5 py-2">
      <dl className="grid grid-cols-2 divide-x divide-slate-200">
        {UKURAN.map(({ label, satuan, nilai }) => (
          <div key={label} className="not-first:pl-2.5">
            <dt className="text-[11px] text-slate-500">{label}</dt>
            <dd className="text-base leading-tight font-semibold text-slate-900 tabular-nums"><NilaiUkuran ukuran={nilai(ukuran)} satuan={satuan} terakhir={ukuran.waktu} /></dd>
          </div>
        ))}
      </dl>
      <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
        Diukur <time dateTime={ukuran.waktu}>{waktuSingkat(ukuran.waktu)}</time>
      </p>
    </div>
  );
}

function TautanKeluar({ pasien: { kunjunganId, nama } }: { pasien: PasienIntensifDTO }) {
  return (
    <Button asChild variant="ghost" size="xs" className={cn(SENTUH, "-mr-1.5 shrink-0 text-slate-600 hover:text-slate-900")}>
      <Link href={alamatKeluarIntensif(kunjunganId)}><DoorOpen aria-hidden="true" />Keluar<span className="sr-only"> intensif, {nama}</span></Link>
    </Button>
  );
}

export function KartuPasien({ penghuni }: { penghuni: PenghuniIntensif }) {
  const { pasien } = penghuni;
  const idNama = `pasien-${pasien.kunjunganId}`;
  const terlambat = pasien.pantauan.lewatMenit > 0;
  return (
    <article
      aria-labelledby={idNama}
      className={cn(
        "relative flex h-full flex-col rounded-xl bg-white shadow-xs ring-1 transition-shadow has-[a:hover]:shadow-md",
        terlambat ? "ring-rose-200" : "ring-transparent",
      )}
    >
      <header className="flex items-start gap-2.5 px-3.5 pt-3">
        <Avatar nama={pasien.nama} className={terlambat ? "bg-rose-100 text-rose-800" : undefined} />
        <div className="min-w-0 flex-1">
          <h3 id={idNama} className="truncate text-[13px] font-semibold text-slate-900"><NamaPasien pasien={pasien} /></h3>
          <p className="truncate text-[11px] text-slate-500 tabular-nums">{ketIdentitas(pasien)}</p>
        </div>
        {pasien.bisaDibuka && <TautanKeluar pasien={pasien} />}
      </header>
      <div className="flex flex-1 flex-col gap-2.5 px-3.5 pt-2.5 pb-3">
        <LetakBed penghuni={penghuni} />
        <TandaVital ukuran={pasien.tandaVital} />
        <DeretTanda tanda={tandaPasien(pasien)} />
        {!pasien.bisaDibuka && <p className="text-[11px] text-slate-500">Rekam medisnya dibuka petugas IGD atau intensif</p>}
      </div>
      <footer className="flex items-center gap-2 border-t border-slate-100 px-3.5 py-2 text-[11px]">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-slate-600">
          <Stethoscope aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
          <span className="truncate">{pasien.dpjpNama ?? TANPA_DPJP}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-slate-500 tabular-nums">
          <CalendarDays aria-hidden="true" className="size-3 text-slate-400" />
          Hari ke-<span className="-ml-1 font-semibold text-slate-800">{pasien.hariKe}</span>
        </span>
      </footer>
    </article>
  );
}
