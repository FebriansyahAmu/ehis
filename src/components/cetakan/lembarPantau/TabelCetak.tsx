import type { ReactNode } from "react";
import { bertanda } from "@/components/shared/medical-records/cairan/katalogCairan";
import { tulisLaju } from "@/components/shared/medical-records/pantau/cairan/teksCairan";
import { IsiSel } from "@/components/shared/medical-records/pantau/IsiSel";
import type { KelompokPantau, Sel } from "@/lib/intensif/pantau/baca";
import { kolomLembar, type JamLembar } from "@/lib/intensif/pantau/lembar";
import type { JamCairanDTO } from "@/lib/schemas/intensif/cairan";
import type { BarisPantauDTO, LembarPantauDTO } from "@/lib/schemas/intensif/pantau";
import { jamLokal } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

export type JamCetak = JamLembar<BarisPantauDTO> & { cairan: JamCairanDTO };

interface Props {
  jam: readonly JamCetak[];
  kelompok: readonly KelompokPantau[];
  acuan: LembarPantauDTO["acuan"];
  petugas: ReadonlyMap<string, number>;
}

const SEL = "h-[4mm] border border-neutral-500 px-0.5 text-center break-words";
const NAMA = "h-[4mm] border border-neutral-500 px-1 text-left font-normal whitespace-nowrap";

const berisi = (sel: Sel | null): boolean => sel !== null && (sel.nilai !== null || sel.tidakDinilai !== null);
const ditandai = ({ tingkat }: Sel): boolean => tingkat === "waspada" || tingkat === "kritis";
const angka = (nilai: number | null): string | null => nilai?.toLocaleString("id-ID") ?? null;

const BARIS_CAIRAN: readonly { label: string; baca: (jam: JamCairanDTO) => string | null }[] = [
  { label: "Masuk mL", baca: ({ masuk }) => angka(masuk) },
  { label: "Keluar mL", baca: ({ keluar }) => angka(keluar) },
  { label: "Urine mL", baca: ({ urine }) => angka(urine) },
  { label: "Urine mL/kg/jam", baca: ({ laju }) => laju && tulisLaju(laju) },
  { label: "Balans berjalan mL", baca: ({ balans }) => (balans === null ? null : bertanda(balans)) },
];

function Judul({ kolom, children }: { kolom: number; children: ReactNode }) {
  return <tr><th scope="rowgroup" colSpan={kolom + 1} className="border border-neutral-500 bg-neutral-100 px-1 py-px text-left font-bold">{children}</th></tr>;
}

export function TabelCetak({ jam, kelompok, acuan, petugas }: Props) {
  const kolom = kolomLembar(jam, null);
  const terisi = kelompok
    .map(({ judul, parameter }) => ({
      judul,
      baris: parameter.map((p) => ({ ...p, sel: kolom.map(({ baris }) => baris && p.baca(baris, acuan)) })).filter(({ sel }) => sel.some(berisi)),
    }))
    .filter(({ baris }) => baris.length > 0);
  const cairan = BARIS_CAIRAN.map(({ label, baca }) => ({ label, isi: jam.map((satu) => baca(satu.cairan)) })).filter(({ isi }) => isi.some(Boolean));

  return (
    <table className="mb-2 w-full table-fixed border-collapse">
      <colgroup>
        <col className="w-[33mm]" />
        {kolom.map(({ kunci }) => <col key={kunci} />)}
      </colgroup>
      <thead>
        <tr>
          <th scope="col" rowSpan={2} className={cn(NAMA, "align-bottom font-bold")}>Parameter</th>
          {jam.map(({ mulaiAt, baris }) => <th key={mulaiAt} scope="colgroup" colSpan={baris.length || 1} className={cn(SEL, "font-bold")}>{jamLokal(mulaiAt)}</th>)}
        </tr>
        <tr>{kolom.map(({ kunci, baris }) => <th key={kunci} scope="col" className={cn(SEL, "font-normal")}>{baris?.jam}</th>)}</tr>
      </thead>
      {terisi.map(({ judul, baris }) => (
        <tbody key={judul}>
          <Judul kolom={kolom.length}>{judul}</Judul>
          {baris.map(({ kunci, label, satuan, sel }) => (
            <tr key={kunci} className="page-break-avoid">
              <th scope="row" className={NAMA}>{label} {satuan}</th>
              {sel.map((satu, i) => <td key={kolom[i].kunci} className={cn(SEL, satu && ditandai(satu) && "bg-neutral-200 font-bold")}>{satu && <IsiSel sel={satu} ditarik={false} />}</td>)}
            </tr>
          ))}
        </tbody>
      ))}
      {cairan.length > 0 && (
        <tbody>
          <Judul kolom={kolom.length}>Cairan</Judul>
          {cairan.map(({ label, isi }) => (
            <tr key={label} className="page-break-avoid">
              <th scope="row" className={NAMA}>{label}</th>
              {jam.map(({ mulaiAt, baris }, i) => <td key={mulaiAt} colSpan={baris.length || 1} className={SEL}>{isi[i]}</td>)}
            </tr>
          ))}
        </tbody>
      )}
      <tbody>
        <tr>
          <th scope="row" className={NAMA}>Petugas</th>
          {kolom.map(({ kunci, baris }) => <td key={kunci} className={SEL}>{baris && petugas.get(baris.perawat)}</td>)}
        </tr>
      </tbody>
    </table>
  );
}
