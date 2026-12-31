import { useId, useState } from "react";
import { ArrowRightFromLine, Clock, FileWarning } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { Avatar, ketIdentitas, TANPA_DPJP } from "@/components/intensif/papan/identitas";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuat } from "@/hooks/useMuat";
import { useSaat } from "@/hooks/useSaat";
import { getPindahanIntensif } from "@/lib/api/intensif/keluar";
import type { PindahanDTO } from "@/lib/schemas/intensif/keluar";
import { fmtDurasi, menitSejak } from "@/lib/time/durasi";
import { waktuSingkat } from "@/lib/time/localTime";
import { DialogPindahan } from "./DialogPindahan";

const SEGARKAN_MS = 60_000;

const ambil = (signal: AbortSignal, _lama: PindahanDTO[] | null, latar: boolean): Promise<PindahanDTO[]> => getPindahanIntensif(signal, latar);

function KartuPindahan({ pindahan, saat, onBuka }: { pindahan: PindahanDTO; saat: number; onBuka?: () => void }) {
  const { mutasiId, nama, dpjpNama, dari, ke, bedKode, sejakAt, alasan, lembarTerisi } = pindahan;
  const idNama = `pindahan-${mutasiId}`;
  return (
    <article aria-labelledby={idNama} className="flex h-full flex-col rounded-xl bg-white shadow-xs">
      <header className="flex items-start gap-2.5 px-3.5 pt-3">
        <Avatar nama={nama} />
        <div className="min-w-0 flex-1">
          <h3 id={idNama} className="truncate text-[13px] font-semibold text-slate-900">{nama}</h3>
          <p className="truncate text-[11px] text-slate-500 tabular-nums">{ketIdentitas(pindahan)}</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-amber-800 tabular-nums">
          <Clock aria-hidden="true" className="size-3" />
          <time dateTime={sejakAt} title={waktuSingkat(sejakAt)}><span className="sr-only">Menunggu </span>{fmtDurasi(menitSejak(sejakAt, saat))}</time>
        </span>
      </header>
      <dl className="grid flex-1 grid-cols-[auto_minmax(0,1fr)] content-start gap-x-3 gap-y-1 px-3.5 py-2.5 text-[11px]">
        <dt className="text-slate-500">Dari</dt>
        <dd className="truncate text-slate-800">{dari}</dd>
        <dt className="text-slate-500">Tujuan</dt>
        <dd className="truncate font-medium text-slate-800 tabular-nums">{ke}{bedKode && `, bed ${bedKode}`}</dd>
        <dt className="text-slate-500">DPJP</dt>
        <dd className="truncate text-slate-800">{dpjpNama ?? TANPA_DPJP}</dd>
        <dt className="text-slate-500">Alasan</dt>
        <dd className="line-clamp-2 text-slate-800">{alasan}</dd>
        {!lembarTerisi && (
          <>
            <dt className="text-slate-500">Transfer</dt>
            <dd className="inline-flex items-center gap-1 text-amber-800"><FileWarning aria-hidden="true" className="size-3 shrink-0" />Lembar transfer belum diisi</dd>
          </>
        )}
      </dl>
      {onBuka && (
        <footer className="flex justify-end border-t border-slate-100 px-3 py-2">
          <Button type="button" size="xs" onClick={onBuka} className={SENTUH}>Periksa dan terima<span className="sr-only"> {nama}</span></Button>
        </footer>
      )}
    </article>
  );
}

export function PindahanIntensif({ onBerubah }: { onBerubah: () => Promise<void> }) {
  const idJudul = useId();
  const { data, galat, muat, segarkan } = useMuat(ambil);
  useBerkala(segarkan, SEGARKAN_MS);
  const pindahan = data ?? [];
  const saat = useSaat();
  const bolehTerima = useCan()("clinical.rekammedis", "update");
  const [dibuka, setDibuka] = useState<PindahanDTO | null>(null);
  return (
    <>
      <GalatMuatan sebutan="Daftar pindahan dari ruangan intensif" adaData={!!data} galat={galat} onUlang={() => void muat()} />
      {pindahan.length > 0 && (
        <section aria-labelledby={idJudul} className="@container rounded-xl bg-amber-50/70 shadow-xs ring-1 ring-amber-200/80">
          <header className="flex items-center gap-3 px-4 pt-3.5 pb-3">
            <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700"><ArrowRightFromLine className="size-3.5" /></span>
            <div className="min-w-0 flex-1">
              <h2 id={idJudul} className="text-sm font-semibold text-amber-950">Pindahan dari ruangan intensif <span className="tabular-nums">({pindahan.length})</span></h2>
              <p className="text-xs text-amber-900">Bednya sudah dipesan. Baca ringkasannya, lalu terima saat pasien tiba di bangsal.</p>
            </div>
          </header>
          <ul className="grid grid-cols-1 gap-2.5 px-3 pb-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
            {pindahan.map((p) => <li key={p.mutasiId}><KartuPindahan pindahan={p} saat={saat} onBuka={bolehTerima ? () => setDibuka(p) : undefined} /></li>)}
          </ul>
        </section>
      )}
      {dibuka && (
        <DialogPindahan
          pindahan={dibuka}
          onTutup={() => setDibuka(null)}
          onBerubah={async () => {
            await Promise.all([muat(), onBerubah()]);
          }}
        />
      )}
    </>
  );
}
