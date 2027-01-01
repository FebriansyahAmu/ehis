import { useId, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { IRAMA, LABEL_IRAMA, type Irama } from "@/lib/intensif/pantau/isi";
import { BATAS_PANTAU, skalaDewasa, type AngkaPantau } from "@/lib/intensif/pantau/nilai";
import { enterLanjut } from "@/lib/ui/enterLanjut";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { ALIRAN_KANUL, fio2Kanul, UDARA_RUANG } from "@/lib/vital/oksigen";
import { tekananRataRata } from "@/lib/vital/tekanan";
import { BeratTinggi, PilihanGcs, PilihanKesadaran, PilihanNyeri, TekananDarah, totalGcsIsian, UkuranTunggal } from "../ttv/bagianVital";
import type { JenisIsian } from "../ttv/DialogTandaVital";
import { IsianAngka } from "../ttv/IsianAngka";
import { pengukuranDari } from "../ttv/isianVital";
import { MedanAngka } from "../ttv/MedanAngka";
import type { PropsIsian } from "../ttv/propsIsian";
import { galatAngka, medanPantauBerubah, periksaPantau, samaIsianPantau, type IsianPantau } from "./isianPantau";
import { PilihanCam } from "./PilihanCam";
import { PilihanPupil } from "./PilihanPupil";
import { NyeriDuaSkala, PilihanRass } from "./PilihanSedasi";

type Props = PropsIsian<IsianPantau>;

const KISI = "grid grid-cols-2 items-start gap-x-3 gap-y-2.5 @lg:grid-cols-4 @3xl:grid-cols-6";
const TANPA_IRAMA = "kosong";

function Bagian({ judul, ket, children }: { judul: string; ket?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section role="group" aria-labelledby={id} className="grid gap-x-4 gap-y-2 border-t border-slate-100 pt-3 first:border-0 first:pt-0 @4xl:grid-cols-[7.5rem_minmax(0,1fr)]">
      <div>
        <h3 id={id} className="text-xs font-semibold text-slate-900">{judul}</h3>
        {ket && <p className="text-[11px] text-slate-600 tabular-nums">{ket}</p>}
      </div>
      <div className="min-w-0 space-y-3">{children}</div>
    </section>
  );
}

function AngkaIntensif({ ukuran, satuan, papanKetik, ket, aksi, props: { id, isian, galat, onUbah } }: {
  ukuran: AngkaPantau;
  satuan: string;
  papanKetik?: "text";
  ket?: string;
  aksi?: ReactNode;
  props: Props;
}) {
  return (
    <MedanAngka
      kunci={kunciMedan(id, ukuran)}
      label={BATAS_PANTAU[ukuran].nama}
      satuan={satuan}
      papanKetik={papanKetik}
      nilai={isian[ukuran]}
      galat={galat[ukuran]}
      galatLangsung={galatAngka(isian, ukuran)}
      ket={ket}
      aksi={aksi}
      onUbah={(nilai) => onUbah({ [ukuran]: nilai, ...(ukuran === "fio2" && { fio2Perkiraan: false }) })}
    />
  );
}

function PilihIrama({ id, isian, onUbah }: Props) {
  const kunci = kunciMedan(id, "irama");
  return (
    <div data-medan={kunci} className="min-w-0">
      <div className="mb-1 flex min-h-6 items-center"><Label htmlFor={kunci} className="text-xs text-slate-800">Irama jantung</Label></div>
      <Select value={isian.irama ?? ""} onValueChange={(nilai) => onUbah({ irama: nilai === TANPA_IRAMA ? null : (nilai as Irama) })}>
        <SelectTrigger id={kunci} size="sm" className="w-full min-w-0 bg-white px-2.5 text-xs">
          <SelectValue placeholder="Pilih" />
        </SelectTrigger>
        <SelectContent>
          {isian.irama && <SelectItem value={TANPA_IRAMA} className="text-xs text-slate-600">Kosongkan</SelectItem>}
          {IRAMA.map((irama) => <SelectItem key={irama} value={irama} className="text-xs">{LABEL_IRAMA[irama].label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function PilihOksigen({ dewasa, onPilih }: { dewasa: boolean; onPilih: (perubahan: Partial<IsianPantau>) => void }) {
  const pilih = (persen: number, fio2Perkiraan: boolean) => onPilih({ fio2: String(persen), fio2Perkiraan });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs" aria-label="Isi FiO₂ dari alat oksigen" className={`${SENTUH} text-slate-500 hover:text-slate-900`}>
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem onSelect={() => pilih(UDARA_RUANG, false)} className="justify-between text-xs tabular-nums">
          Udara ruang <span className="text-slate-600">{UDARA_RUANG} %</span>
        </DropdownMenuItem>
        {dewasa && <DropdownMenuLabel className="text-[11px] font-medium text-slate-600">Kanul nasal, nilainya perkiraan</DropdownMenuLabel>}
        {dewasa && ALIRAN_KANUL.map((liter) => (
          <DropdownMenuItem key={liter} onSelect={() => pilih(fio2Kanul(liter), true)} className="justify-between text-xs tabular-nums">
            {liter} L/menit <span className="text-slate-600">± {fio2Kanul(liter)} %</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function keteranganMap(isian: IsianPantau): string {
  const { tdSistolik, tdDiastolik, mapArteri } = pengukuranDari(isian).vitalSigns;
  const terhitung = tekananRataRata(tdSistolik, tdDiastolik);
  if (mapArteri !== undefined && tdSistolik !== null && tdDiastolik !== null && (mapArteri <= tdDiastolik || mapArteri >= tdSistolik)) {
    return "Di luar sistolik dan diastolik, periksa lagi";
  }
  return terhitung === null ? "Bila ada jalur arteri" : `Terhitung ${terhitung}. Isi bila ada jalur arteri`;
}

function IsianLembarPantau(props: Props) {
  const { isian, kelompok, onUbah } = props;
  const dewasa = skalaDewasa(kelompok);
  return (
    <div onKeyDown={enterLanjut} className="space-y-3">
      <Bagian judul="Sirkulasi">
        <div className={KISI}>
          <TekananDarah {...props} />
          <IsianAngka {...props} ukuran="mapArteri" label="MAP arteri" satuan="mmHg" ket={keteranganMap(isian)} />
          <UkuranTunggal ukuran="nadi" props={props} />
          <PilihIrama {...props} />
          <AngkaIntensif ukuran="cvp" satuan="mmHg" papanKetik="text" ket="cmH₂O dibagi 1,36" props={props} />
        </div>
      </Bagian>
      <Bagian judul="Pernapasan">
        <div className={KISI}>
          <UkuranTunggal ukuran="respirasi" props={props} />
          <UkuranTunggal ukuran="spo2" props={props} />
          <AngkaIntensif ukuran="fio2" satuan="%" ket={isian.fio2Perkiraan ? "Perkiraan dari kanul nasal" : undefined} aksi={<PilihOksigen dewasa={dewasa} onPilih={onUbah} />} props={props} />
          <AngkaIntensif ukuran="etco2" satuan="mmHg" props={props} />
        </div>
      </Bagian>
      <Bagian judul="Kesadaran" ket={`GCS: ${totalGcsIsian(isian)}`}>
        <PilihanGcs {...props} />
        <PilihanKesadaran {...props} />
        <PilihanPupil {...props} />
      </Bagian>
      <Bagian judul={dewasa ? "Sedasi dan nyeri" : "Nyeri"}>
        {dewasa ? (
          <>
            <PilihanRass {...props} />
            <NyeriDuaSkala {...props} />
            <PilihanCam {...props} />
          </>
        ) : <PilihanNyeri {...props} />}
      </Bagian>
      <Bagian judul="Suhu dan badan" ket="Berat dan tinggi hanya bila diukur sekarang">
        <div className={KISI}>
          <UkuranTunggal ukuran="suhu" props={props} />
          <BeratTinggi {...props} />
        </div>
      </Bagian>
    </div>
  );
}

export const ISIAN_PANTAU: JenisIsian<IsianPantau> = {
  nama: "Pengukuran lembar pantau", Isian: IsianLembarPantau, periksa: periksaPantau, sama: samaIsianPantau, medanBerubah: medanPantauBerubah,
};
