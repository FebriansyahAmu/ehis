import { LABEL_DERAJAT, type FungsiGinjal } from "@/lib/ginjal/fungsiGinjal";
import { localYmd, tanggalKalender } from "@/lib/time/localTime";

const angka = (nilai: number) => nilai.toLocaleString("id-ID", { maximumFractionDigits: 2 });

export const tulisEgfr = ({ egfr, derajat }: FungsiGinjal): string | null =>
  egfr === null ? null : `eGFR ${egfr} mL/menit/1,73 m²${derajat ? ` (${derajat}, ${LABEL_DERAJAT[derajat]})` : ""}`;

const tulisNilai = ({ kreatinin, tulisan }: FungsiGinjal): string => tulisan ?? (kreatinin === null ? "tidak terbaca" : `${angka(kreatinin)} mg/dL`);

const tanpaEgfr = ({ kreatinin }: FungsiGinjal): string =>
  kreatinin === null ? "eGFR tidak bisa dihitung dari hasil ini. Pastikan angkanya ke Lab" : "eGFR tidak dihitung: rumusnya hanya untuk usia 18 tahun ke atas";

export const tulisKreatinin = (fungsi: FungsiGinjal): string =>
  `Kreatinin ${tulisNilai(fungsi)}, ${tanggalKalender(localYmd(fungsi.pada))}${fungsi.lama ? " (hasil lama)" : ""}`;

export function RincianGinjal({ fungsi }: { fungsi: FungsiGinjal }) {
  const { egfrTubuh, crcl } = fungsi;
  return (
    <ul className="tabular-nums">
      <li className="font-medium">{tulisEgfr(fungsi) ?? tanpaEgfr(fungsi)}</li>
      <li>{tulisKreatinin(fungsi)}</li>
      {(egfrTubuh !== null || crcl !== null) && (
        <li>
          {[egfrTubuh !== null && `Menurut luas tubuh pasien ${egfrTubuh} mL/menit`, crcl !== null && `Cockcroft-Gault ${crcl} mL/menit`].filter(Boolean).join(". ")}
        </li>
      )}
    </ul>
  );
}
