import { useId, useState } from "react";
import { MonitorDot } from "lucide-react";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { sebutPantau } from "@/lib/intensif/pantau/baca";
import type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";
import { toLocalInputValue, waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { hitungNews2 } from "@/lib/vital/news2";
import { IsianWaktu } from "../ttv/IsianWaktu";
import { pengukuranDari } from "../ttv/isianVital";
import { LencanaNews2 } from "../ttv/LencanaNews2";
import { catatTandaVital } from "../ttv/useTandaVital";
import { ISIAN_PANTAU } from "./IsianLembarPantau";
import { DRAF_PANTAU, isianPantauKosong, medanPantauBerubah, pantauDari, periksaPantau, samaIsianPantau, type IsianPantau } from "./isianPantau";

const { Isian } = ISIAN_PANTAU;

export function CatatPantau({ kunjunganId, lembar: { acuan, terkini, pantauTerakhir }, onTersimpan, onTutup }: {
  kunjunganId: string;
  lembar: Pick<LembarPantauDTO, "acuan" | "terkini" | "pantauTerakhir">;
  onTersimpan: (id: string) => void;
  onTutup: () => void;
}) {
  const id = useId();
  const [ditinggalPada] = useState(() => DRAF_PANTAU.baca(kunjunganId)?.pada);
  const { isian, berubah, lanjutan, ubah, mulaiDari } = useIsianDraf(DRAF_PANTAU, kunjunganId, isianPantauKosong(), {
    sama: samaIsianPantau,
    pasang: ({ isian: lama }) => ({ ...lama, waktu: lama.waktu ?? (ditinggalPada ? toLocalInputValue(new Date(ditinggalPada).toISOString()) : null) }),
  });
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(id);
  const terakhir = pantauTerakhir && sebutPantau(pantauTerakhir);

  function ubahIsian(perubahan: Partial<IsianPantau>) {
    ubah(perubahan);
    lupakanGalat(medanPantauBerubah(perubahan));
  }

  function mulaiUlang() {
    mulaiDari(isianPantauKosong());
    lupakanGalat();
  }

  function simpan() {
    const { galat: salah, isi } = periksaPantau(isian, acuan.kelompok);
    void kirim(salah ?? {}, async () => {
      if (!isi) return;
      const tersimpan = await catatTandaVital(kunjunganId, isi);
      mulaiUlang();
      onTersimpan(tersimpan.id);
      toast.success("Pengukuran tersimpan", `Diukur ${waktuSingkat(tersimpan.waktuObservasi)}`);
      onTutup();
    });
  }

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => !buka && onTutup()}
      ikon={MonitorDot}
      judul="Catat pengukuran"
      deskripsi="Isi yang diukur saja, yang dikosongkan dicatat tidak diukur. Isian yang belum disimpan tetap ada saat jendela ini ditutup."
      simpan="Simpan"
      memproses={memproses}
      galat={pesan}
      belumDisimpan={[]}
      tombolLain={berubah && <LencanaNews2 hasil={hitungNews2({ ...pengukuranDari(isian), pantau: pantauDari(isian) }, acuan.umurTahun)} />}
      onSimpan={simpan}
      className="sm:max-w-5xl"
    >
      <div className="space-y-3">
        {lanjutan && <LanjutanDraf pada={lanjutan.pada} judulBuang="Buang isian pengukuran?" isian={["Pengukuran yang belum disimpan"]} onUlang={mulaiUlang} />}
        <IsianWaktu id={id} waktu={isian.waktu} galat={galat.waktuObservasi} onUbah={(waktu) => ubahIsian({ waktu })} />
        {terakhir && <p className="text-[11px]/relaxed text-slate-600 tabular-nums">Terakhir {waktuSingkat(pantauTerakhir.waktuObservasi)}: {terakhir}</p>}
        <fieldset disabled={memproses} className="min-w-0 rounded-xl bg-white p-3">
          <legend className="sr-only">Hasil pengukuran</legend>
          <Isian id={id} isian={isian} kelompok={acuan.kelompok} galat={galat} terkini={terkini} onUbah={ubahIsian} />
        </fieldset>
      </div>
    </KerangkaDialog>
  );
}
