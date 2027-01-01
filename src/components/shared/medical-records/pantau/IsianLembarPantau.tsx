import { ChevronDown } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IRAMA, LABEL_IRAMA } from "@/lib/intensif/pantau/isi";
import { skalaDewasa } from "@/lib/intensif/pantau/nilai";
import { enterLanjut } from "@/lib/ui/enterLanjut";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { ALIRAN_KANUL, fio2Kanul, UDARA_RUANG } from "@/lib/vital/oksigen";
import { tekananRataRata } from "@/lib/vital/tekanan";
import { BeratTinggi, PilihanGcs, PilihanKesadaran, PilihanNyeri, TekananDarah, totalGcsIsian, UkuranTunggal } from "../ttv/bagianVital";
import type { JenisIsian } from "../ttv/DialogTandaVital";
import { IsianAngka } from "../ttv/IsianAngka";
import { pengukuranDari } from "../ttv/isianVital";
import type { PropsIsian } from "../ttv/propsIsian";
import { AngkaIntensif } from "./AngkaIntensif";
import { BagianIsian as Bagian, KISI } from "./BagianIsian";
import { medanPantauBerubah, periksaPantau, samaIsianPantau, type IsianPantau } from "./isianPantau";
import { PilihanCam } from "./PilihanCam";
import { PilihanPantau } from "./PilihanPantau";
import { PilihanPupil } from "./PilihanPupil";
import { NyeriDuaSkala, PilihanRass } from "./PilihanSedasi";
import { BagianVentilator } from "./ventilator/BagianVentilator";

type Props = PropsIsian<IsianPantau>;

const OPSI_IRAMA = IRAMA.map((nilai) => ({ nilai, label: LABEL_IRAMA[nilai].label }));

function PilihOksigen({ dewasa, isian: { fio2, fio2Perkiraan: perkiraan }, onPilih }: { dewasa: boolean; isian: IsianPantau; onPilih: (perubahan: Partial<IsianPantau>) => void }) {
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
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={perkiraan} disabled={!fio2.trim()} onCheckedChange={(fio2Perkiraan) => onPilih({ fio2Perkiraan })} className="text-xs">
          Tandai nilai ini perkiraan
        </DropdownMenuCheckboxItem>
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
          <PilihanPantau kunci={kunciMedan(props.id, "irama")} label="Irama jantung" opsi={OPSI_IRAMA} nilai={isian.irama} onUbah={(irama) => onUbah({ irama })} />
          <AngkaIntensif ukuran="cvp" satuan="mmHg" papanKetik="text" ket="cmH₂O dibagi 1,36" props={props} />
        </div>
      </Bagian>
      <Bagian judul="Pernapasan">
        <div className={KISI}>
          <UkuranTunggal ukuran="respirasi" props={props} />
          <UkuranTunggal ukuran="spo2" props={props} />
          <AngkaIntensif ukuran="fio2" satuan="%" ket={isian.fio2Perkiraan ? "Perkiraan dari alat oksigennya" : undefined} aksi={<PilihOksigen dewasa={dewasa} isian={isian} onPilih={onUbah} />} props={props} />
          <AngkaIntensif ukuran="etco2" satuan="mmHg" props={props} />
        </div>
      </Bagian>
      <BagianVentilator {...props} />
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
