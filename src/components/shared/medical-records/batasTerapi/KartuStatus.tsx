import type { ReactNode } from "react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { konsultasiBelum } from "@/lib/batas-terapi/aturan";
import { penetapanAsal, TULIS_TINJAU } from "@/lib/batas-terapi/berlaku";
import { ARTI_STATUS, artiStatus } from "@/lib/batas-terapi/status";
import type { BatasTerapiDTO, KeputusanBatasDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { RincianKeputusan } from "./RincianKeputusan";
import { tampilanStatus } from "./tampilanStatus";

const NADA = {
  emerald: { latar: "bg-emerald-50/70", ikon: "bg-emerald-100 text-emerald-700" },
  rose: { latar: "bg-rose-50/80", ikon: "bg-rose-100 text-rose-700" },
  slate: { latar: "bg-slate-50", ikon: "bg-slate-200/70 text-slate-600" },
};

const KATA_AKSI = { Tetapkan: "Ditetapkan", Tinjau: "Ditinjau ulang", Cabut: "Dikembalikan", Lama: "Dicatat" };

export const tulisPenetapan = ({ aksi, dokter, petugas, pada, tempat }: KeputusanBatasDTO): string =>
  `${KATA_AKSI[aksi]} ${dokter ?? petugas}, ${waktuSingkat(pada)}, ${tempat}`;

export function KartuStatus({ state: { ringkas, berlaku, sebelumnya, riwayat }, aksi }: { state: BatasTerapiDTO; aksi: ReactNode }) {
  const { status, tinjau } = ringkas;
  const { label, arti } = artiStatus(status);
  const { ikon: Ikon, nada } = tampilanStatus(status);
  const asal = berlaku && penetapanAsal(riwayat, berlaku);
  return (
    <Card className={cn(KARTU, "min-w-0 overflow-hidden")}>
      <section aria-label="Status resusitasi saat ini">
        <div className={cn("flex flex-wrap items-start gap-3 p-4", NADA[nada].latar)}>
          <span aria-hidden="true" className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", NADA[nada].ikon)}>
            <Ikon className="size-5" />
          </span>
          <div className="min-w-0 flex-1 basis-60">
            <h3 role="status" className="text-base font-semibold text-slate-900">{label}</h3>
            <p className="text-xs/relaxed text-slate-700">{arti}</p>
            {berlaku && <p className="mt-1 text-[11px]/relaxed text-slate-600 tabular-nums">{tulisPenetapan(berlaku)}</p>}
            {asal && asal.id !== berlaku.id && <p className="text-[11px]/relaxed text-slate-600 tabular-nums">{tulisPenetapan(asal)}</p>}
          </div>
          {aksi}
        </div>
        <div className="flex flex-col gap-3 p-4 empty:hidden">
          {tinjau && <Catatan nada="amber">{TULIS_TINJAU[tinjau]}</Catatan>}
          {berlaku && konsultasiBelum(berlaku) && (
            <Catatan nada="amber">Pendapat tim konsultasi belum tercatat. Lengkapi lewat tombol Ubah begitu konsultasinya selesai.</Catatan>
          )}
          {sebelumnya && (
            <Catatan nada="amber">
              {sebelumnya.perawatanIni
                ? `Di formulir lama, ${waktuSingkat(sebelumnya.pada)}, pasien ini tercatat ${ARTI_STATUS[sebelumnya.status].label}. Catatan itu belum berlaku sampai dokter menetapkannya di sini.`
                : `Pada perawatan sebelumnya, ${waktuSingkat(sebelumnya.pada)}, pasien berstatus ${ARTI_STATUS[sebelumnya.status].label}. Status itu tidak terbawa ke perawatan ini. Tanyakan lagi ke pasien atau keluarganya.`}
            </Catatan>
          )}
          {berlaku && <RincianKeputusan keputusan={berlaku} />}
        </div>
      </section>
    </Card>
  );
}
