import type { ReactNode } from "react";
import KopSuratEklaim from "@/components/eklaim/berkas/KopSuratEklaim";
import type { PasienFormulir } from "@/components/cetakan/batasTerapi/LembarBatasTerapi";
import { useRsProfil } from "@/lib/master/rsProfilClient";

export interface PasienLembar extends PasienFormulir {
  dpjp: string;
}

export function KerangkaLembar({ pasien: { nama, noRM, tanggalLahir, gender, dpjp }, judul, ket, kop = false, children }: {
  pasien: PasienLembar;
  judul: string;
  ket: ReactNode;
  kop?: boolean;
  children: ReactNode;
}) {
  const { nama: namaRs } = useRsProfil();
  const identitas = [nama, `No. RM ${noRM}`, `lahir ${tanggalLahir}`, gender === "L" ? "laki-laki" : "perempuan", `DPJP ${dpjp}`];
  return (
    <div className="w-full bg-white p-[8mm] font-sans text-[9px]/[1.35] text-black tabular-nums print:p-0">
      {kop && <div className="mb-1.5"><KopSuratEklaim variant="compact" /></div>}
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <td className="pb-1.5">
              <div className="flex items-baseline justify-between gap-4 border-y border-black py-1">
                <p className="text-[11px]"><b>{judul}</b> {ket}</p>
                <p className="text-right text-[10px]"><b>{identitas[0]}</b>, {identitas.slice(1).join(", ")}{!kop && `. ${namaRs}`}</p>
              </div>
            </td>
          </tr>
        </thead>
        <tbody>
          <tr><td>{children}</td></tr>
        </tbody>
      </table>
    </div>
  );
}
