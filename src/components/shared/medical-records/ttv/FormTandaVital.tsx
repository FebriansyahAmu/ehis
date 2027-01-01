import { useId, useState } from "react";
import { BagianKartu } from "@/components/shared/BagianKartu";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { KakiForm } from "@/components/shared/KakiForm";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import type { AcuanVital, ObservationDTO, ObservationInput } from "@/lib/schemas/observation";
import { toLocalInputValue, waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { hitungNews2 } from "@/lib/vital/news2";
import type { VitalTerkini } from "@/lib/vital/terkini";
import { IsianTandaVital } from "./IsianTandaVital";
import { IsianWaktu } from "./IsianWaktu";
import { DRAF_VITAL, isianKosong, medanBerubah, pengukuranDari, periksaIsian, samaIsianVital, type IsianVital } from "./isianVital";
import { LencanaNews2 } from "./LencanaNews2";

interface Props {
  kunjunganId: string;
  acuan: AcuanVital;
  terkini: VitalTerkini | null;
  onCatat: (isi: ObservationInput) => Promise<ObservationDTO>;
}

export function FormTandaVital({ kunjunganId, acuan, terkini, onCatat }: Props) {
  const id = useId();
  const [ditinggalPada] = useState(() => DRAF_VITAL.baca(kunjunganId)?.pada);
  const { isian, berubah, lanjutan, ubah, mulaiDari } = useIsianDraf(DRAF_VITAL, kunjunganId, isianKosong(), {
    sama: samaIsianVital,
    pasang: ({ isian: lama }) => ({ ...lama, waktu: lama.waktu ?? (ditinggalPada ? toLocalInputValue(new Date(ditinggalPada).toISOString()) : null) }),
  });
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(id);

  function ubahIsian(perubahan: Partial<IsianVital>) {
    ubah(perubahan);
    lupakanGalat(medanBerubah(perubahan));
  }

  function mulaiUlang() {
    mulaiDari(isianKosong());
    lupakanGalat();
  }

  function simpan() {
    const { galat: salah, isi } = periksaIsian(isian, acuan.kelompok);
    void kirim(salah ?? {}, async () => {
      if (!isi) return;
      const { waktuObservasi } = await onCatat(isi);
      mulaiUlang();
      toast.success("Tanda vital tersimpan", `Diukur ${waktuSingkat(waktuObservasi)}`);
    });
  }

  return (
    <BagianKartu
      judul="Catat tanda vital"
      ket="Yang tidak bisa diukur diberi alasannya lewat tombol di samping namanya."
      aksi={<IsianWaktu id={id} waktu={isian.waktu} galat={galat.waktuObservasi} onUbah={(waktu) => ubahIsian({ waktu })} />}
    >
      <form
        noValidate
        aria-label="Catat tanda vital"
        onSubmit={(e) => {
          e.preventDefault();
          simpan();
        }}
        className="space-y-3"
      >
        {lanjutan && <LanjutanDraf pada={lanjutan.pada} judulBuang="Buang isian tanda vital?" isian={["Tanda vital yang belum disimpan"]} onUlang={mulaiUlang} />}
        <fieldset disabled={memproses} className="min-w-0">
          <legend className="sr-only">Hasil pengukuran</legend>
          <IsianTandaVital id={id} isian={isian} kelompok={acuan.kelompok} galat={galat} terkini={terkini} onUbah={ubahIsian} />
        </fieldset>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3">
          {berubah && <LencanaNews2 hasil={hitungNews2(pengukuranDari(isian), acuan.umurTahun)} />}
          <KakiForm simpan="Simpan" galat={pesan} memproses={memproses} className="ml-auto" />
        </div>
      </form>
    </BagianKartu>
  );
}
