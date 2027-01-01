import type { ReactNode } from "react";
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

const TUNGGAL = [
  { ukuran: "nadi", satuan: "x/mnt" },
  { ukuran: "respirasi", satuan: "x/mnt" },
  { ukuran: "suhu", satuan: "°C" },
  { ukuran: "spo2", satuan: "%" },
] as const;

const BAGIAN_GCS: readonly { ukuran: BagianGcs; judul: string }[] = [
  { ukuran: "gcsEye", judul: "Mata (E)" },
  { ukuran: "gcsVerbal", judul: "Verbal (V)" },
  { ukuran: "gcsMotor", judul: "Motorik (M)" },
];

const SKALA_NYERI: OpsiChip[] = Array.from({ length: 11 }, (_, i) => ({ nilai: String(i), label: String(i) }));
const KESADARAN: OpsiChip[] = STATUS_KESADARAN.map((s) => ({ nilai: s, label: LABEL_KESADARAN[s] }));

function Blok({ judul, ket, aksi, children }: { judul: string; ket?: ReactNode; aksi?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 rounded-lg bg-slate-50 p-3">
      <legend className="sr-only">{judul}</legend>
      <div className="mb-2 flex min-h-6 flex-wrap items-center justify-between gap-x-3">
        <p aria-hidden="true" className="text-xs font-semibold text-slate-900">{judul}</p>
        {ket && <p className="text-[11px] text-slate-600 tabular-nums">{ket}</p>}
        {aksi}
      </div>
      {children}
    </fieldset>
  );
}

function TidakDinilai({ id, parameter, props }: { id: string; parameter: ParameterVital; props: PropsIsianVital }) {
  const { isian, galat, onUbah } = props;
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

function TekananDarah(props: PropsIsianVital) {
  const { id, isian, galat, onUbah } = props;
  const palpasi = isian.tidakDinilai.td === "Palpasi";
  if (isian.tidakDinilai.td && !palpasi) return <div className="col-span-2"><TidakDinilai id={id} parameter="td" props={props} /></div>;

  const alasan = <TombolAlasan parameter="td" onPilih={(a) => onUbah(pilihAlasan(isian, "td", a))} />;
  return (
    <div data-medan={kunciMedan(id, "td")} role="group" aria-label="Tekanan darah" className="col-span-2 min-w-0">
      <div className="grid grid-cols-2 gap-2">
        <IsianAngka {...props} ukuran="tdSistolik" label="Sistolik" satuan="mmHg" />
        {palpasi ? (
          <div className="min-w-0">
            <p className="mb-1 flex min-h-6 items-center text-xs font-medium text-slate-800">Diastolik</p>
            <AlasanTerpilih parameter="td" alasan="Palpasi" onHapus={() => onUbah(pilihAlasan(isian, "td", null))} />
          </div>
        ) : <IsianAngka {...props} ukuran="tdDiastolik" label="Diastolik" satuan="mmHg" aksi={alasan} />}
      </div>
      {galat.td && <p className="mt-1 text-[11px] text-rose-700">{galat.td}</p>}
    </div>
  );
}

function PilihanGcs({ ukuran, judul, ...props }: PropsIsianVital & { ukuran: BagianGcs; judul: string }) {
  const { id, isian, kelompok, galat, onUbah } = props;
  if (isian.tidakDinilai[ukuran]) return <TidakDinilai id={id} parameter={ukuran} props={props} />;
  return (
    <PilihanChip
      id={kunciMedan(id, ukuran)}
      judul={judul}
      opsi={pilihanGcs(kelompok)[ukuran]}
      nilai={isian[ukuran]}
      onUbah={(nilai) => onUbah({ [ukuran]: nilai })}
      galat={galat[ukuran]}
      aksi={<TombolAlasan parameter={ukuran} onPilih={(a) => onUbah(pilihAlasan(isian, ukuran, a))} />}
    />
  );
}

export function IsianTandaVital(props: PropsIsianVital) {
  const { id, isian, galat, terkini, onUbah } = props;
  const pengukuran = pengukuranDari(isian);
  const total = totalGcs(pengukuran.vitalSigns);
  const sisa = belumDiisi(isian);
  const terakhir = (ukuran: "beratBadan" | "tinggiBadan", satuan: string) => {
    const pada = terkini?.waktu[ukuran];
    return pada && terkini ? `Terakhir ${angkaVital(terkini.vitalSigns[ukuran])} ${satuan}, ${waktuSingkat(pada)}` : undefined;
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 items-start gap-x-3 gap-y-2.5 @lg:grid-cols-4 @3xl:grid-cols-6">
        <TekananDarah {...props} />
        {TUNGGAL.map(({ ukuran, satuan }) => isian.tidakDinilai[ukuran] ? (
          <TidakDinilai key={ukuran} id={id} parameter={ukuran} props={props} />
        ) : (
          <IsianAngka
            key={ukuran}
            {...props}
            ukuran={ukuran}
            label={LABEL_PARAMETER[ukuran]}
            satuan={satuan}
            aksi={<TombolAlasan parameter={ukuran} onPilih={(a) => onUbah(pilihAlasan(isian, ukuran, a))} />}
          />
        ))}
      </div>

      <Blok judul="GCS" ket={total === null ? rincianGcs(pengukuran) ?? "Pilih ketiganya" : `Total ${total} dari 15`}>
        <div className="grid items-start gap-3 @4xl:grid-cols-3">
          {BAGIAN_GCS.map((bagian) => <PilihanGcs key={bagian.ukuran} {...props} {...bagian} />)}
        </div>
      </Blok>

      <div className="grid items-start gap-3 @3xl:grid-cols-2">
        <Blok judul="Kesadaran dan nyeri">
          <div className="space-y-2.5">
            {isian.tidakDinilai.kesadaran ? <TidakDinilai id={id} parameter="kesadaran" props={props} /> : (
              <PilihanChip
                id={kunciMedan(id, "kesadaran")}
                judul="Kesadaran"
                opsi={KESADARAN}
                nilai={isian.kesadaran ?? ""}
                onUbah={(nilai) => onUbah({ kesadaran: nilai as StatusKesadaran })}
                galat={galat.kesadaran}
                aksi={<TombolAlasan parameter="kesadaran" onPilih={(a) => onUbah(pilihAlasan(isian, "kesadaran", a))} />}
              />
            )}
            {isian.tidakDinilai.skalaNyeri ? <TidakDinilai id={id} parameter="skalaNyeri" props={props} /> : (
              <PilihanChip
                id={kunciMedan(id, "skalaNyeri")}
                judul="Skala nyeri (0 tidak nyeri, 10 paling nyeri)"
                opsi={SKALA_NYERI}
                nilai={isian.skalaNyeri}
                onUbah={(nilai) => onUbah({ skalaNyeri: nilai })}
                galat={galat.skalaNyeri}
                aksi={<TombolAlasan parameter="skalaNyeri" onPilih={(a) => onUbah(pilihAlasan(isian, "skalaNyeri", a))} />}
                className="gap-1 [&>button]:min-w-7 [&>button]:px-1.5"
              />
            )}
          </div>
        </Blok>
        <Blok judul="Berat dan tinggi badan" ket="Isi hanya bila ditimbang atau diukur sekarang">
          <div className="grid grid-cols-2 gap-3">
            <IsianAngka {...props} ukuran="beratBadan" label="Berat" satuan="kg" ket={terakhir("beratBadan", "kg")} />
            <IsianAngka {...props} ukuran="tinggiBadan" label="Tinggi" satuan="cm" ket={terakhir("tinggiBadan", "cm")} />
          </div>
        </Blok>
      </div>

      {sisa.length > 0 && sisa.length < PARAMETER_VITAL.length && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => onUbah(sisanyaTidakDiukur(isian))}
          className={cn(SENTUH, "text-slate-700")}
        >
          Tandai {sisa.length} yang kosong sebagai tidak diukur
        </Button>
      )}
    </div>
  );
}
