import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { waktuSingkat } from "@/lib/time/localTime";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { cn } from "@/lib/ui/utils";
import { angkaVital } from "@/lib/vital/bacaan";
import { rincianGcs, totalGcs } from "@/lib/vital/gcs";
import { LABEL_KESADARAN, LABEL_PARAMETER, PARAMETER_VITAL, STATUS_KESADARAN, type ParameterVital, type StatusKesadaran } from "@/lib/vital/parameter";
import { AlasanTerpilih, TombolAlasan } from "./AlasanDinilai";
import { IsianAngka } from "./IsianAngka";
import { belumDiisi, pengukuranDari, pilihAlasan, sisanyaTidakDiukur } from "./isianVital";
import { PilihanChip, type OpsiChip } from "./PilihanChip";
import { pilihanGcs, type BagianGcs } from "./pilihanGcs";
import type { PropsIsianVital } from "./propsIsian";

const SATUAN = { nadi: "x/mnt", respirasi: "x/mnt", suhu: "°C", spo2: "%" } as const;
export type UkuranTunggal = keyof typeof SATUAN;

const BAGIAN_GCS: readonly { ukuran: BagianGcs; judul: string }[] = [
  { ukuran: "gcsEye", judul: "Mata (E)" },
  { ukuran: "gcsVerbal", judul: "Verbal (V)" },
  { ukuran: "gcsMotor", judul: "Motorik (M)" },
];

const SKALA_NYERI: OpsiChip[] = Array.from({ length: 11 }, (_, i) => ({ nilai: String(i), label: String(i) }));
const KESADARAN: OpsiChip[] = STATUS_KESADARAN.map((s) => ({ nilai: s, label: LABEL_KESADARAN[s] }));
export const CHIP_RAPAT = "gap-1 [&>button]:min-w-7 [&>button]:px-1.5";

const alasanUntuk = ({ isian, onUbah }: PropsIsianVital, parameter: ParameterVital) => (
  <TombolAlasan parameter={parameter} onPilih={(alasan) => onUbah(pilihAlasan(isian, parameter, alasan))} />
);

function TidakDinilai({ parameter, props }: { parameter: ParameterVital; props: PropsIsianVital }) {
  const { id, isian, galat, onUbah } = props;
  const alasan = isian.tidakDinilai[parameter];
  if (!alasan) return null;
  return (
    <div data-medan={kunciMedan(id, parameter)} className="min-w-0">
      <p className="mb-1 flex min-h-6 items-center text-xs font-medium text-slate-800">{LABEL_PARAMETER[parameter]}</p>
      <AlasanTerpilih parameter={parameter} alasan={alasan} onHapus={() => onUbah(pilihAlasan(isian, parameter, null))} />
      {galat[parameter] && <p className="mt-1 text-[11px] text-rose-700">{galat[parameter]}</p>}
    </div>
  );
}

export function TekananDarah(props: PropsIsianVital) {
  const { id, isian, galat, onUbah } = props;
  const palpasi = isian.tidakDinilai.td === "Palpasi";
  if (isian.tidakDinilai.td && !palpasi) return <div className="col-span-2"><TidakDinilai parameter="td" props={props} /></div>;
  return (
    <div data-medan={kunciMedan(id, "td")} role="group" aria-label="Tekanan darah" className="col-span-2 min-w-0">
      <div className="grid grid-cols-2 gap-2">
        <IsianAngka {...props} ukuran="tdSistolik" label="Sistolik" satuan="mmHg" />
        {palpasi ? (
          <div className="min-w-0">
            <p className="mb-1 flex min-h-6 items-center text-xs font-medium text-slate-800">Diastolik</p>
            <AlasanTerpilih parameter="td" alasan="Palpasi" onHapus={() => onUbah(pilihAlasan(isian, "td", null))} />
          </div>
        ) : <IsianAngka {...props} ukuran="tdDiastolik" label="Diastolik" satuan="mmHg" aksi={alasanUntuk(props, "td")} />}
      </div>
      {galat.td && <p className="mt-1 text-[11px] text-rose-700">{galat.td}</p>}
    </div>
  );
}

export function UkuranTunggal({ ukuran, props }: { ukuran: UkuranTunggal; props: PropsIsianVital }) {
  if (props.isian.tidakDinilai[ukuran]) return <TidakDinilai parameter={ukuran} props={props} />;
  return <IsianAngka {...props} ukuran={ukuran} label={LABEL_PARAMETER[ukuran]} satuan={SATUAN[ukuran]} aksi={alasanUntuk(props, ukuran)} />;
}

export function totalGcsIsian(isian: PropsIsianVital["isian"]): string {
  const pengukuran = pengukuranDari(isian);
  const total = totalGcs(pengukuran.vitalSigns);
  return total === null ? rincianGcs(pengukuran) ?? "Pilih ketiganya" : `${total} dari 15`;
}

export function PilihanGcs(props: PropsIsianVital) {
  const { id, isian, kelompok, galat, onUbah } = props;
  return (
    <div className="grid items-start gap-3 @4xl:grid-cols-3">
      {BAGIAN_GCS.map(({ ukuran, judul }) => isian.tidakDinilai[ukuran] ? <TidakDinilai key={ukuran} parameter={ukuran} props={props} /> : (
        <PilihanChip
          key={ukuran}
          id={kunciMedan(id, ukuran)}
          judul={judul}
          opsi={pilihanGcs(kelompok)[ukuran]}
          nilai={isian[ukuran]}
          onUbah={(nilai) => onUbah({ [ukuran]: nilai })}
          galat={galat[ukuran]}
          aksi={alasanUntuk(props, ukuran)}
        />
      ))}
    </div>
  );
}

export function PilihanKesadaran(props: PropsIsianVital) {
  const { id, isian, galat, onUbah } = props;
  if (isian.tidakDinilai.kesadaran) return <TidakDinilai parameter="kesadaran" props={props} />;
  return (
    <PilihanChip
      id={kunciMedan(id, "kesadaran")}
      judul="Kesadaran"
      opsi={KESADARAN}
      nilai={isian.kesadaran ?? ""}
      onUbah={(nilai) => onUbah({ kesadaran: nilai as StatusKesadaran })}
      galat={galat.kesadaran}
      aksi={alasanUntuk(props, "kesadaran")}
    />
  );
}

export function PilihanNyeri(props: PropsIsianVital) {
  const { id, isian, galat, onUbah } = props;
  if (isian.tidakDinilai.skalaNyeri) return <TidakDinilai parameter="skalaNyeri" props={props} />;
  return (
    <PilihanChip
      id={kunciMedan(id, "skalaNyeri")}
      judul="Skala nyeri (0 tidak nyeri, 10 paling nyeri)"
      opsi={SKALA_NYERI}
      nilai={isian.skalaNyeri}
      onUbah={(nilai) => onUbah({ skalaNyeri: nilai })}
      galat={galat.skalaNyeri}
      aksi={alasanUntuk(props, "skalaNyeri")}
      className={CHIP_RAPAT}
    />
  );
}

export function BeratTinggi(props: PropsIsianVital) {
  const { terkini } = props;
  const terakhir = (ukuran: "beratBadan" | "tinggiBadan", satuan: string) => {
    const pada = terkini?.waktu[ukuran];
    return pada && terkini ? `Terakhir ${angkaVital(terkini.vitalSigns[ukuran])} ${satuan}, ${waktuSingkat(pada)}` : undefined;
  };
  return (
    <>
      <IsianAngka {...props} ukuran="beratBadan" label="Berat" satuan="kg" ket={terakhir("beratBadan", "kg")} />
      <IsianAngka {...props} ukuran="tinggiBadan" label="Tinggi" satuan="cm" ket={terakhir("tinggiBadan", "cm")} />
    </>
  );
}

export function TandaiSisanya({ isian, onUbah }: Pick<PropsIsianVital, "isian" | "onUbah">) {
  const sisa = belumDiisi(isian);
  if (sisa.length === 0 || sisa.length === PARAMETER_VITAL.length) return null;
  return (
    <Button type="button" variant="ghost" size="xs" onClick={() => onUbah(sisanyaTidakDiukur(isian))} className={cn(SENTUH, "text-slate-700")}>
      Tandai {sisa.length} yang kosong sebagai tidak diukur
    </Button>
  );
}
