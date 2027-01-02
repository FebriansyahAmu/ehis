import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { useSaat } from "@/hooks/useSaat";
import { berosilasi, LABEL_MODE, MODE_VENTILATOR, tekananDorong, ventilatorPada } from "@/lib/intensif/pantau/ventilator";
import { localInputToIso, waktuSingkat } from "@/lib/time/localTime";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { angkaVital } from "@/lib/vital/bacaan";
import type { PropsIsian } from "../../ttv/propsIsian";
import { AngkaIntensif } from "../AngkaIntensif";
import { BagianIsian, KISI } from "../BagianIsian";
import { pantauDari, type IsianPantau } from "../isianPantau";
import { PilihanPantau } from "../PilihanPantau";
import { gantiMode, samakanSetelan, VENTILATOR_KOSONG, ventilatorTerisi } from "./isianVentilator";
import { useKeadaanVentilator } from "./konteksVentilator";

type Props = PropsIsian<IsianPantau>;

const OPSI_MODE = MODE_VENTILATOR.map((nilai) => ({ nilai, label: LABEL_MODE[nilai].label }));

function AngkaSetelan({ beratPrediksi, props }: { beratPrediksi: number | null; props: Props }) {
  const setelan = pantauDari(props.isian).ventilator;
  const dorong = setelan && tekananDorong(setelan);
  const perKg = setelan?.ventTidal && beratPrediksi ? angkaVital(setelan.ventTidal / beratPrediksi) : null;
  return (
    <>
      <AngkaIntensif ukuran="ventLaju" satuan="x/mnt" props={props} />
      <AngkaIntensif ukuran="ventTekanan" satuan="cmH₂O" ket="Mode tekanan atau PS" props={props} />
      <AngkaIntensif ukuran="ventPeep" satuan="cmH₂O" props={props} />
      <AngkaIntensif ukuran="ventTidal" satuan="mL" ket={perKg ? `${perKg} mL per kg berat prediksi` : "Yang keluar dari pasien"} props={props} />
      <AngkaIntensif ukuran="ventPuncak" satuan="cmH₂O" props={props} />
      <AngkaIntensif ukuran="ventPlato" satuan="cmH₂O" ket={dorong === null ? "Bila diukur" : `Tekanan dorong ${dorong}`} props={props} />
    </>
  );
}

function AngkaOsilasi(props: Props) {
  return (
    <>
      <AngkaIntensif ukuran="ventFrekuensi" satuan="Hz" props={props} />
      <AngkaIntensif ukuran="ventAmplitudo" satuan="cmH₂O" ket="ΔP di layar alat" props={props} />
      <AngkaIntensif ukuran="ventRerata" satuan="cmH₂O" ket="Mean airway pressure" props={props} />
    </>
  );
}

export function BagianVentilator(props: Props) {
  const { id, isian, galat, onUbah } = props;
  const keadaan = useKeadaanVentilator();
  const kini = new Date(useSaat()).toISOString();
  const terisi = ventilatorTerisi(isian);
  const berjalan = keadaan !== null && ventilatorPada(keadaan.episode, (isian.waktu && localInputToIso(isian.waktu)) || kini) !== null;
  const terakhir = berjalan ? keadaan.setelanTerakhir : null;

  if (!berjalan && !terisi) {
    return keadaan?.onBukaVentilator && (
      <BagianIsian judul="Ventilator">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
          Tidak ada ventilator yang berjalan pada jam ini.
          <Button type="button" variant="link" size="xs" className={`${SENTUH} h-auto px-0 text-emerald-800`} onClick={keadaan.onBukaVentilator}>Catat pemasangannya</Button>
        </p>
      </BagianIsian>
    );
  }

  return (
    <BagianIsian judul="Ventilator" ket="FiO₂ diisi di Pernapasan">
      {keadaan && !berjalan && (
        <p role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Ventilator tidak tercatat berjalan pada jam ini, jadi setelan baru belum bisa disimpan.
          <Button type="button" variant="outline" size="xs" className={`${SENTUH} bg-white`} onClick={() => onUbah(VENTILATOR_KOSONG)}>Kosongkan</Button>
        </p>
      )}
      {terakhir && !terisi && (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="xs" className={`${SENTUH} bg-white tabular-nums`} onClick={() => onUbah(samakanSetelan(terakhir.setelan))}>
            Samakan dengan {waktuSingkat(terakhir.waktu)}
          </Button>
          <span className="text-[11px] text-slate-600">
            {berosilasi(terakhir.setelan.mode) ? "Frekuensi, amplitudo, dan tekanan rata-rata." : "Mode, laju, tekanan, dan PEEP. Yang terukur tetap diisi sendiri."}
          </span>
        </div>
      )}
      <div className={KISI}>
        <div className="col-span-2">
          <PilihanPantau kunci={kunciMedan(id, "ventMode")} label="Mode" opsi={OPSI_MODE} nilai={isian.ventMode} galat={galat.ventMode} onUbah={(ventMode) => onUbah(gantiMode(ventMode))} />
        </div>
        {berosilasi(isian.ventMode) ? <AngkaOsilasi {...props} /> : <AngkaSetelan beratPrediksi={keadaan?.beratPrediksi ?? null} props={props} />}
      </div>
    </BagianIsian>
  );
}
