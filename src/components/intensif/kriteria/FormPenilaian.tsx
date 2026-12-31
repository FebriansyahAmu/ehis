import { useId } from "react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { simpanPenilaianIntensif } from "@/lib/api/intensif/penilaian";
import { kirimPasti, perluMuatUlang, pesanKirim } from "@/lib/draf/kirimPasti";
import { daftarArah, type Arah } from "@/lib/intensif/kriteria/kriteria";
import { tulisKeputusan } from "@/lib/intensif/jawaban";
import { perluAlasan, perluPrioritas } from "@/lib/intensif/kriteria/penilaian";
import type { BahanPenilaianDTO, PenilaianStateDTO, SimpanPenilaianInput } from "@/lib/schemas/intensif/penilaian";
import { toast } from "@/lib/ui/toastStore";
import { DaftarButir } from "./DaftarButir";
import { butirIsian, DRAF_PENILAIAN, hitungButir, ISIAN_KOSONG, periksaPenilaian, tandai, type IsianPenilaian } from "./isianPenilaian";
import { PanelKeputusan } from "./PanelKeputusan";

interface Props {
  kunjunganId: string;
  arah: Arah;
  bahan: BahanPenilaianDTO;
  dokterSendiri: PenilaianStateDTO["dokterSendiri"];
  onTersimpan: () => Promise<void>;
  onMuatUlang: () => Promise<void>;
}

export function FormPenilaian({ kunjunganId, arah, bahan, dokterSendiri, onTersimpan, onMuatUlang }: Props) {
  const uid = useId();
  const { isian, berubah, lanjutan, ubah, mulaiDari } = useIsianDraf(DRAF_PENILAIAN[arah], kunjunganId, ISIAN_KOSONG);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid, pesanKirim);
  const butir = butirIsian(daftarArah(bahan, arah), isian.tanda);
  const hitungan = hitungButir(butir);

  if (butir.length === 0) return <Catatan>Kriteria {arah.toLowerCase()} untuk ruangan ini masih kosong di Master.</Catatan>;

  const memakaiPrioritas = perluPrioritas(arah, isian.memenuhi);
  const memakaiAlasan = isian.memenuhi !== null && perluAlasan(arah, hitungan, isian.memenuhi);

  function atur(patch: Partial<IsianPenilaian>) {
    ubah(patch);
    lupakanGalat({ ...patch, ...("dokter" in patch && { dokterPegawaiId: null }) });
  }

  function mulaiUlang() {
    mulaiDari(ISIAN_KOSONG);
    lupakanGalat();
  }

  function simpan() {
    const { memenuhi, prioritas, alasan, dokter } = isian;
    void kirim(periksaPenilaian(arah, butir, isian, !dokterSendiri), async () => {
      if (memenuhi === null) return;
      const isi: SimpanPenilaianInput = {
        arah,
        sidik: bahan.sidik,
        terpenuhi: butir.filter((b) => b.terpenuhi).map(({ id }) => id),
        memenuhi,
        prioritas: memakaiPrioritas ? prioritas : null,
        alasan: memakaiAlasan ? alasan.trim() : "",
        dokterPegawaiId: dokterSendiri ? null : dokter?.pegawaiId ?? null,
      };
      const tersimpan = await kirimPasti(`penilaian-intensif:${kunjunganId}:${arah}`, isi, (kiriman, id) => simpanPenilaianIntensif(kunjunganId, kiriman, id));
      mulaiUlang();
      toast.success("Penilaian disimpan", tulisKeputusan(tersimpan));
      await onTersimpan();
    }, (e) => {
      if (perluMuatUlang(e)) void onMuatUlang();
    });
  }

  return (
    <form
      noValidate
      aria-label={`Penilaian kriteria ${arah.toLowerCase()}`}
      onSubmit={(e) => {
        e.preventDefault();
        simpan();
      }}
      className="flex min-w-0 flex-col gap-4"
    >
      {lanjutan && <LanjutanDraf pada={lanjutan.pada} judulBuang="Kosongkan penilaian ini?" isian={[DRAF_PENILAIAN[arah].nama]} onUlang={mulaiUlang} />}
      <div className="grid min-w-0 items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
        <DaftarButir arah={arah} butir={butir} onTandai={(b, terpenuhi) => atur({ tanda: tandai(isian.tanda, b, terpenuhi) })} />
        <PanelKeputusan
          awalan={uid}
          kunjunganId={kunjunganId}
          arah={arah}
          hitungan={hitungan}
          isian={isian}
          tampil={{ prioritas: memakaiPrioritas, alasan: memakaiAlasan }}
          dokterSendiri={dokterSendiri}
          galat={galat}
          pesan={pesan}
          memproses={memproses}
          onUbah={atur}
          onKosongkan={berubah ? mulaiUlang : undefined}
        />
      </div>
    </form>
  );
}
