import type { ReactNode } from "react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { beratTinggi, kelompokPantau, type Sel } from "@/lib/intensif/pantau/baca";
import type { BarisPantauDTO } from "@/lib/schemas/intensif/pantau";
import type { AcuanVital } from "@/lib/schemas/observation";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { NADA_TEKS } from "../ttv/nadaVital";
import type { AksiBaris } from "../ttv/useTargetKoreksi";

interface Props {
  baris: BarisPantauDTO;
  acuan: AcuanVital;
  aksi: AksiBaris | null;
  lain: boolean;
}

const adaIsi = ({ nilai, tidakDinilai, arti }: Sel): boolean => nilai !== null || tidakDinilai !== null || arti !== null;

function kelompokTerisi(baris: BarisPantauDTO, acuan: AcuanVital) {
  return kelompokPantau(acuan)
    .map(({ judul, parameter }) => ({
      judul,
      isi: parameter.map(({ kunci, label, satuan, baca }) => ({ kunci, label, satuan, sel: baca(baris, acuan) })).filter(({ sel }) => adaIsi(sel)),
    }))
    .filter(({ isi }) => isi.length > 0);
}

function Nilai({ sel: { nilai, arti, tidakDinilai, tingkat }, satuan, ditarik }: { sel: Sel; satuan: string; ditarik: boolean }) {
  const ket = nilai === null ? tidakDinilai ?? arti : arti;
  return (
    <dd>
      {nilai !== null && <span className={cn("text-xs font-medium", ditarik ? "text-slate-500 line-through" : NADA_TEKS[tingkat])}>{nilai} {satuan}</span>}
      {nilai === null && <span className="text-xs text-slate-700">{tidakDinilai ? "Tidak dinilai" : "—"}</span>}
      {ket && <span className="block text-[11px]/snug text-slate-600">{ket}</span>}
    </dd>
  );
}

const Catatan = ({ children }: { children: ReactNode }) => <p className="text-[11px]/relaxed text-slate-600">{children}</p>;

export function RincianUkur({ baris, acuan, aksi, lain }: Props) {
  const { ditarik, mengoreksiId, perawat, jam, waktuObservasi } = baris;
  const badan = beratTinggi(baris);
  return (
    <div className="space-y-2.5 tabular-nums">
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-slate-900">
          <time dateTime={waktuObservasi} className={cn(ditarik && "text-slate-500 line-through")}>{jam}</time>
          {mengoreksiId && !ditarik && <span className="ml-1.5 text-[11px] font-normal text-slate-600">koreksi</span>}
        </p>
        <p className="truncate text-[11px] text-slate-600">{perawat}</p>
      </div>
      {ditarik && <Catatan>{ditarik.diganti ? "Dikoreksi" : "Dibatalkan"} oleh {ditarik.oleh}, {waktuSingkat(ditarik.pada)}. Alasan: {ditarik.alasan}</Catatan>}
      {kelompokTerisi(baris, acuan).map(({ judul, isi }) => (
        <section key={judul} aria-label={judul}>
          <p aria-hidden="true" className="mb-1 rounded bg-slate-50 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">{judul}</p>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-1.5 @md:grid-cols-3">
            {isi.map(({ kunci, label, satuan, sel }) => (
              <div key={kunci} className="min-w-0">
                <dt className="text-[11px] text-slate-600">{label}</dt>
                <Nilai sel={sel} satuan={satuan} ditarik={ditarik !== null} />
              </div>
            ))}
          </dl>
        </section>
      ))}
      {badan && <Catatan>{badan}</Catatan>}
      {lain && <Catatan>Dicatat sebelum rawat inap ini didaftarkan, jadi koreksinya lewat kunjungan asalnya.</Catatan>}
      {aksi && !ditarik && !lain && (
        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
          <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => aksi.onKoreksi(baris)}>Koreksi nilai</Button>
          <Button type="button" variant="ghost" size="xs" className={cn(SENTUH, "text-rose-700 hover:bg-rose-50 hover:text-rose-800")} onClick={() => aksi.onBatalkan(baris)}>Batalkan catatan</Button>
        </div>
      )}
    </div>
  );
}
