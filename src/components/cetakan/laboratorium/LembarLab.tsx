import type { ReactNode } from "react";
import KopSuratEklaim from "@/components/eklaim/berkas/KopSuratEklaim";
import type { LabOrder } from "@/components/lab/labShared";

const WAKTU = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });
const TANGGAL = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" });

export const fmtWaktuLab = (iso: string | undefined) => (iso ? WAKTU.format(new Date(iso)) : "—");

export function LembarLab({ judul, order, children }: { judul: string; order: LabOrder; children: ReactNode }) {
  const lahir = order.tanggalLahir ? `${TANGGAL.format(new Date(order.tanggalLahir))} (${order.usia} th)` : "—";
  const identitas: [string, string][] = [
    ["Nama pasien", order.namaPasien],
    ["No. order", order.noOrder],
    ["No. RM", order.noRM],
    ["Waktu order", fmtWaktuLab(order.timestamps.order)],
    ["Tanggal lahir", lahir],
    ["Pengirim", order.dokter],
    ["Jenis kelamin", order.gender === "L" ? "Laki-laki" : "Perempuan"],
    ["Unit asal", order.unitAsal],
  ];
  return (
    <div className="w-full bg-white px-10 pt-6 pb-8 font-sans text-[11px] text-black">
      <KopSuratEklaim />
      <h1 className="mt-3 text-center text-[13px] font-bold tracking-tight">{judul}</h1>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 border-y border-black py-2">
        {identitas.map(([nama, isi]) => (
          <div key={nama} className="grid grid-cols-[6.25rem_minmax(0,1fr)] gap-1">
            <dt>{nama}</dt>
            <dd className="font-semibold tabular-nums">: {isi}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  );
}

export function TabelCetak({ kolom, baris }: { kolom: readonly string[]; baris: readonly (readonly string[])[] }) {
  return (
    <table className="mt-3 w-full border-collapse">
      <thead>
        <tr>
          {kolom.map((k) => (
            <th key={k} scope="col" className="border border-black px-2 py-1 text-left text-[10px] font-semibold">{k}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {baris.map((sel, i) => (
          <tr key={i} className="page-break-avoid">
            {sel.map((isi, j) => (
              <td key={kolom[j]} className="border border-black px-2 py-1 tabular-nums">{isi}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function TandaTangan({ kiri, kanan }: { kiri: [string, string]; kanan: [string, string] }) {
  return (
    <div className="page-break-avoid mt-8 flex justify-between gap-6">
      {[kiri, kanan].map(([peran, nama]) => (
        <div key={peran} className="w-56 text-center">
          <p>{peran}</p>
          <p className="mt-14 border-t border-black pt-0.5 font-semibold">{nama || "\u00a0"}</p>
        </div>
      ))}
    </div>
  );
}
