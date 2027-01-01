import type { ReactNode } from "react";
import type { CairanLembarDTO, JamCairanDTO } from "@/lib/schemas/intensif/cairan";
import type { IOTipe } from "@/lib/schemas/intakeOutput/intakeOutput";
import { jamLokal } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { BarisCairan, type BatalkanEntri } from "../../cairan/BarisCairan";
import { ARAH, bertanda, mL } from "../../cairan/katalogCairan";
import { PopoverRincian } from "../PopoverRincian";
import { KepalaKelompok, NamaBaris } from "../bagianTabel";
import { artiLaju, tulisLaju } from "./teksCairan";

interface Props {
  jam: readonly { mulaiAt: string; baris: readonly unknown[] }[];
  cairan: CairanLembarDTO;
  onBatalkan: BatalkanEntri | null;
}

const angka = (nilai: number): string => nilai.toLocaleString("id-ID");

function SelRincian({ tipe, pukul, jam: { masuk, keluar, entri }, onBatalkan }: { tipe: IOTipe; pukul: string; jam: JamCairanDTO; onBatalkan: BatalkanEntri | null }) {
  const milik = entri.filter((e) => e.tipe === tipe);
  if (milik.length === 0) return null;
  const jumlah = tipe === "intake" ? masuk : keluar;
  const sebutan = `Cairan ${ARAH[tipe].toLowerCase()} jam ${pukul}`;
  return (
    <PopoverRincian
      label={`${sebutan}, ${jumlah === null ? "dibatalkan" : mL(jumlah)}`}
      judul={sebutan}
      isi={jumlah === null ? "batal" : angka(jumlah)}
      className={jumlah === null ? "font-normal text-slate-500" : tipe === "intake" ? "text-sky-800" : "text-amber-800"}
    >
      {(setelahTutup) => (
        <>
          <p className="text-[13px] font-semibold text-slate-900">{sebutan}</p>
          <ul className="divide-y divide-slate-100">
            {milik.map((e) => <BarisCairan key={e.id} entri={e} onBatalkan={onBatalkan && setelahTutup(onBatalkan)} />)}
          </ul>
        </>
      )}
    </PopoverRincian>
  );
}

interface SelJam {
  isi: ReactNode;
  arti?: string;
  kurang?: boolean;
}

function BarisPerJam({ label, satuan, jam, perJam, sel }: {
  label: string;
  satuan: string;
  jam: Props["jam"];
  perJam: readonly JamCairanDTO[];
  sel: (satu: JamCairanDTO, pukul: string) => SelJam | null;
}) {
  return (
    <tr className="group">
      <NamaBaris label={label} satuan={satuan} />
      {perJam.map((satu, i) => {
        const { mulaiAt, baris } = jam[i];
        const terisi = sel(satu, jamLokal(mulaiAt));
        return (
          <td
            key={mulaiAt}
            colSpan={baris.length || 1}
            title={terisi?.arti}
            className={cn("border-b border-l border-b-slate-100 border-l-slate-200 px-0.5 text-center whitespace-nowrap text-slate-900 group-hover:bg-slate-50", terisi?.kurang && "bg-amber-50 font-semibold text-amber-900")}
          >
            {terisi?.isi}
            {terisi?.arti && <span className="sr-only">, {terisi.arti}</span>}
          </td>
        );
      })}
    </tr>
  );
}

const ARAH_BARIS = ["intake", "output"] as const;

export function BarisTabelCairan({ jam, cairan, onBatalkan }: Props) {
  const kolom = jam.reduce((jumlah, { baris }) => jumlah + (baris.length || 1), 0);
  const isian = { jam, perJam: cairan.jam };
  return (
    <tbody>
      <KepalaKelompok judul="Cairan" kolom={kolom} />
      {ARAH_BARIS.map((tipe) => (
        <BarisPerJam key={tipe} {...isian} label={ARAH[tipe]} satuan="mL" sel={(satu, pukul) => ({ isi: <SelRincian tipe={tipe} pukul={pukul} jam={satu} onBatalkan={onBatalkan} /> })} />
      ))}
      <BarisPerJam {...isian} label="Urine" satuan="mL" sel={({ urine }) => (urine === null ? null : { isi: angka(urine) })} />
      {cairan.hari.iwlHari.dasar.beratBadan !== null && (
        <BarisPerJam {...isian} label="Urine per kg" satuan="mL/jam" sel={({ laju }) => laju && { isi: tulisLaju(laju), arti: artiLaju(laju), kurang: laju.kurang }} />
      )}
      <BarisPerJam {...isian} label="Balans berjalan" satuan="mL" sel={({ balans }) => (balans === null ? null : { isi: <span className="font-medium">{bertanda(balans)}</span> })} />
    </tbody>
  );
}
