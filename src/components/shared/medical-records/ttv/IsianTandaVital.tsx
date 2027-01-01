import type { ReactNode } from "react";
import {
  BeratTinggi, PilihanGcs, PilihanKesadaran, PilihanNyeri, TandaiSisanya, TekananDarah, totalGcsIsian, UkuranTunggal,
} from "./bagianVital";
import type { PropsIsianVital } from "./propsIsian";

function Blok({ judul, ket, children }: { judul: string; ket?: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 rounded-lg bg-slate-50 p-3">
      <legend className="sr-only">{judul}</legend>
      <div className="mb-2 flex min-h-6 flex-wrap items-center justify-between gap-x-3">
        <p aria-hidden="true" className="text-xs font-semibold text-slate-900">{judul}</p>
        {ket && <p className="text-[11px] text-slate-600 tabular-nums">{ket}</p>}
      </div>
      {children}
    </fieldset>
  );
}

export function IsianTandaVital(props: PropsIsianVital) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 items-start gap-x-3 gap-y-2.5 @lg:grid-cols-4 @3xl:grid-cols-6">
        <TekananDarah {...props} />
        <UkuranTunggal ukuran="nadi" props={props} />
        <UkuranTunggal ukuran="respirasi" props={props} />
        <UkuranTunggal ukuran="suhu" props={props} />
        <UkuranTunggal ukuran="spo2" props={props} />
      </div>
      <Blok judul="GCS" ket={totalGcsIsian(props.isian)}>
        <PilihanGcs {...props} />
      </Blok>
      <div className="grid items-start gap-3 @3xl:grid-cols-2">
        <Blok judul="Kesadaran dan nyeri">
          <div className="space-y-2.5">
            <PilihanKesadaran {...props} />
            <PilihanNyeri {...props} />
          </div>
        </Blok>
        <Blok judul="Berat dan tinggi badan" ket="Isi hanya bila ditimbang atau diukur sekarang">
          <div className="grid grid-cols-2 gap-3">
            <BeratTinggi {...props} />
          </div>
        </Blok>
      </div>
      <TandaiSisanya {...props} />
    </div>
  );
}
