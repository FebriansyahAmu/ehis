import { useId, useState, type ComponentType } from "react";
import { HeartPulse } from "lucide-react";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { Medan } from "@/components/shared/Medan";
import { Textarea } from "@/components/ui/textarea";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { BATAS_ALASAN_KOREKSI, type AcuanVital, type ObservationInput } from "@/lib/schemas/observation";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import type { KelompokUmur } from "@/lib/vital/batas";
import type { VitalTerkini } from "@/lib/vital/terkini";
import { IsianTandaVital } from "./IsianTandaVital";
import { IsianWaktu } from "./IsianWaktu";
import { medanBerubah, periksaIsian, samaIsianVital, type HasilPeriksa, type IsianVital } from "./isianVital";
import type { PropsIsian } from "./propsIsian";

export interface JenisIsian<T extends IsianVital> {
  nama: string;
  Isian: ComponentType<PropsIsian<T>>;
  periksa: (isian: T, kelompok: KelompokUmur | null) => HasilPeriksa;
  sama: (a: T, b: T) => boolean;
  medanBerubah: (perubahan: Partial<T>) => object;
}

export const ISIAN_VITAL: JenisIsian<IsianVital> = {
  nama: "Tanda vital", Isian: IsianTandaVital, periksa: periksaIsian, sama: samaIsianVital, medanBerubah,
};

interface Props<T extends IsianVital> {
  jenis: JenisIsian<T>;
  judul: string;
  deskripsi: string;
  awal: T;
  acuan: AcuanVital;
  terkini: VitalTerkini | null;
  koreksi?: boolean;
  onSimpan: (isi: ObservationInput, alasan: string) => Promise<void>;
  onTutup: () => void;
}

export function DialogTandaVital<T extends IsianVital>({ jenis, judul, deskripsi, awal, acuan, terkini, koreksi = false, onSimpan, onTutup }: Props<T>) {
  const { nama, Isian } = jenis;
  const id = useId();
  const [isian, setIsian] = useState(awal);
  const [alasan, setAlasan] = useState("");
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(id);
  const berubah = !jenis.sama(isian, awal) || isian.waktu !== awal.waktu;

  function ubah(perubahan: Partial<T>) {
    setIsian((lama) => ({ ...lama, ...perubahan }));
    lupakanGalat(jenis.medanBerubah(perubahan));
  }

  function simpan() {
    const { galat: salah, isi } = jenis.periksa(isian, acuan.kelompok);
    const tanpaAlasan = koreksi && !alasan.trim() ? { alasan: "Isi alasan koreksinya" } : {};
    void kirim({ ...salah, ...tanpaAlasan }, async () => {
      if (!isi) return;
      await onSimpan(isi, alasan.trim());
      onTutup();
    });
  }

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => !buka && onTutup()}
      ikon={HeartPulse}
      judul={judul}
      deskripsi={deskripsi}
      simpan={koreksi ? "Simpan koreksi" : "Simpan"}
      siap={!koreksi || berubah}
      memproses={memproses}
      galat={pesan}
      belumDisimpan={berubah ? [nama] : []}
      onSimpan={simpan}
      className="sm:max-w-5xl"
    >
      <div className="space-y-3">
        <IsianWaktu id={id} waktu={isian.waktu} galat={galat.waktuObservasi} wajib={koreksi} onUbah={(waktu) => ubah({ waktu } as Partial<T>)} />
        <div className="rounded-xl bg-white p-3">
          <Isian id={id} isian={isian} kelompok={acuan.kelompok} galat={galat} terkini={terkini} onUbah={ubah} />
        </div>
        {koreksi && (
          <div data-medan={kunciMedan(id, "alasan")}>
            <Medan id={`${id}-alasan-isi`} label="Alasan koreksi" galat={galat.alasan}>
              {(atribut) => (
                <Textarea
                  {...atribut}
                  rows={2}
                  maxLength={BATAS_ALASAN_KOREKSI}
                  value={alasan}
                  onChange={(e) => {
                    setAlasan(e.target.value);
                    lupakanGalat({ alasan: true });
                  }}
                  className="bg-white text-xs md:text-xs"
                />
              )}
            </Medan>
          </div>
        )}
      </div>
    </KerangkaDialog>
  );
}
