import type { PenghuniIntensif } from "@/lib/intensif/ringkasan";
import { waktuSingkat } from "@/lib/time/localTime";
import { ketIdentitas, LetakBed, NamaPasien, TANPA_DPJP } from "./identitas";
import { DeretTanda, tandaPasien } from "./TandaPasien";
import { NilaiUkuran, UKURAN } from "./ukuran";

const KEPALA = ["Pasien", "Bed", ...UKURAN.map(({ label }) => label), "Diukur", "Keadaan", "DPJP", "Hari ke"];

function BarisPasien({ penghuni }: { penghuni: PenghuniIntensif }) {
  const { pasien } = penghuni;
  const { tandaVital, dpjpNama, hariKe } = pasien;
  return (
    <tr className="group/baris relative transition-colors has-[a:hover]:bg-slate-50">
      <th scope="row" className="sticky left-0 z-1 max-w-52 bg-white px-3 py-2 text-left font-normal transition-colors group-has-[a:hover]/baris:bg-slate-50 @5xl:static">
        <span className="block truncate font-semibold text-slate-900"><NamaPasien pasien={pasien} /></span>
        <span className="block truncate text-[11px] text-slate-500 tabular-nums">{ketIdentitas(pasien)}</span>
      </th>
      <td className="max-w-72 min-w-56 px-3 py-2"><LetakBed penghuni={penghuni} /></td>
      {UKURAN.map(({ label, satuan, nilai }) => (
        <td key={label} className="px-3 py-2 font-semibold whitespace-nowrap text-slate-900 tabular-nums">
          <NilaiUkuran ukuran={tandaVital && nilai(tandaVital)} satuan={satuan} terakhir={tandaVital?.waktu} />
        </td>
      ))}
      <td className="px-3 py-2 whitespace-nowrap text-slate-600 tabular-nums">
        {tandaVital ? <time dateTime={tandaVital.waktu}>{waktuSingkat(tandaVital.waktu)}</time> : "—"}
      </td>
      <td className="min-w-48 px-3 py-2"><DeretTanda tanda={tandaPasien(pasien)} /></td>
      <td className="max-w-48 truncate px-3 py-2 text-slate-700">{dpjpNama ?? TANPA_DPJP}</td>
      <td className="px-3 py-2 text-slate-700 tabular-nums">{hariKe}</td>
    </tr>
  );
}

export function TabelPasien({ penghuni, idJudul }: { penghuni: readonly PenghuniIntensif[]; idJudul: string }) {
  return (
    <div role="region" aria-labelledby={idJudul} tabIndex={0} className="relative overflow-x-auto rounded-xl bg-white shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <table className="w-full min-w-4xl text-left text-xs">
        <thead className="bg-slate-50 text-[11px] text-slate-500">
          <tr>
            {KEPALA.map((judul) => <th key={judul} scope="col" className="px-3 py-2 font-medium whitespace-nowrap first:sticky first:left-0 first:z-1 first:bg-slate-50">{judul}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {penghuni.map((p) => <BarisPasien key={p.pasien.kunjunganId} penghuni={p} />)}
        </tbody>
      </table>
    </div>
  );
}
