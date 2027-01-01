import { useEffect, useId, useRef } from "react";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { BagianKartu } from "@/components/shared/BagianKartu";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { useBuktiPetugas } from "@/hooks/useBuktiPetugas";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { membatasiTerapi } from "@/lib/batas-terapi/aturan";
import { diputuskanPasien } from "@/lib/batas-terapi/dasar";
import { isiDisaksikan } from "@/lib/batas-terapi/isiDisaksikan";
import { ARTI_STATUS, STATUS_DIBATASI, STATUS_RESUSITASI, tanpaResusitasi } from "@/lib/batas-terapi/status";
import { perluMuatUlang, pesanKirim } from "@/lib/draf/kirimPasti";
import type { BatasTerapiDTO, DokterTercatat, PutuskanBatasInput } from "@/lib/schemas/batasTerapi/batasTerapi";
import { localYmd } from "@/lib/time/localTime";
import { BagianDasar, BagianPenjelasan } from "./BagianDasar";
import { BagianSaksi } from "./BagianSaksi";
import { BagianPerawatan, BagianTerapi } from "./BagianTerapi";
import { BagianTim } from "./BagianTim";
import { DRAF_BATAS_TERAPI, isianAwal, keInput, kelengkapan, periksaIsian, type IsianBatas } from "./isianBatas";
import { PanelKeputusan } from "./PanelKeputusan";

interface Props {
  kunjunganId: string;
  state: BatasTerapiDTO;
  pemutus: DokterTercatat;
  fokus: boolean;
  onPutuskan: (input: PutuskanBatasInput) => Promise<BatasTerapiDTO>;
  onTersimpan: (state: BatasTerapiDTO) => void;
  onMuatUlang: () => Promise<void>;
  onTutup: () => void;
}

const opsiStatus = (dibatasi: boolean) =>
  (dibatasi ? STATUS_DIBATASI : STATUS_RESUSITASI).map((nilai) => ({ nilai, label: ARTI_STATUS[nilai].label, ket: ARTI_STATUS[nilai].arti }));

export function FormKeputusan({ kunjunganId, state: { berlaku, kebijakan }, pemutus, fokus, onPutuskan, onTersimpan, onMuatUlang, onTutup }: Props) {
  const uid = useId();
  const awal = isianAwal(berlaku);
  const form = useRef<HTMLFormElement>(null);
  const { isian, berubah, lanjutan, ubah, mulaiDari } = useIsianDraf(DRAF_BATAS_TERAPI, kunjunganId, awal);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid, pesanKirim);
  const { status, dasar, terapi } = isian;
  const keputusan = status && keInput({ ...isian, status });
  const { bukti, catat } = useBuktiPetugas(keputusan ? isiDisaksikan(keputusan) : "");
  const hariIni = localYmd(new Date());
  const kurang = periksaIsian(isian, { hariIni, kebijakanAda: kebijakan !== null, pemutusId: pemutus.pegawaiId, saksiAda: bukti !== null });

  useEffect(() => {
    if (!fokus) return;
    form.current?.scrollIntoView({ block: "nearest" });
    form.current?.querySelector<HTMLElement>("[role=radio]")?.focus({ preventScroll: true });
  }, [fokus]);

  function atur(patch: Partial<IsianBatas>) {
    ubah(patch);
    lupakanGalat(patch);
  }

  function catatSaksi(baru: typeof bukti) {
    catat(baru);
    lupakanGalat({ buktiSaksi: null });
  }

  function simpan() {
    void kirim(kurang, async () => {
      if (!keputusan) return;
      const tersimpan = await onPutuskan({ ...keputusan, buktiSaksi: bukti?.bukti ?? null });
      mulaiDari(awal);
      onTersimpan(tersimpan);
    }, (e) => {
      if (perluMuatUlang(e)) void onMuatUlang();
    });
  }

  const bagian = { awalan: uid, isian, galat, onUbah: atur };

  return (
    <form
      ref={form}
      noValidate
      aria-label="Keputusan batas terapi"
      onSubmit={(e) => {
        e.preventDefault();
        simpan();
      }}
      className="flex min-w-0 flex-col gap-4"
    >
      {lanjutan && (
        <LanjutanDraf
          pada={lanjutan.pada}
          dasarBerubah={lanjutan.dasarBerubah}
          namaData="Status resusitasi pasien ini"
          judulBuang="Mulai dari awal?"
          isian={[DRAF_BATAS_TERAPI.nama]}
          onUlang={() => {
            mulaiDari(awal);
            lupakanGalat();
          }}
        />
      )}
      <div className="grid min-w-0 items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="@container flex min-w-0 flex-col gap-4">
          <BagianKartu judul="Status resusitasi">
            <BagianMedan awalan={uid} medan="status">
              <PilihanIsian
                judul="Bila jantung atau napas pasien berhenti"
                opsi={opsiStatus(tanpaResusitasi(awal.status))}
                nilai={status}
                onUbah={(pilihan) => atur({ status: pilihan })}
                galat={galat.status}
                kolom="grid-cols-1 @2xl:grid-cols-3"
              />
            </BagianMedan>
          </BagianKartu>
          {keputusan && tanpaResusitasi(status) && (
            <>
              <BagianDasar {...bagian} />
              {dasar && <BagianPenjelasan {...bagian} />}
              {status === "Kenyamanan" && <BagianPerawatan {...bagian} />}
              {(kebijakan || membatasiTerapi(terapi)) && <BagianTerapi {...bagian} kebijakan={kebijakan} />}
              {dasar && !diputuskanPasien(dasar) && <BagianTim {...bagian} kunjunganId={kunjunganId} pemutus={pemutus} hariIni={hariIni} />}
              <BagianSaksi awalan={uid} kunjunganId={kunjunganId} keputusan={keputusan} galat={galat.buktiSaksi} bukti={bukti} onBukti={catatSaksi} />
            </>
          )}
        </div>
        <PanelKeputusan
          awalan={uid}
          isian={isian}
          bagian={kelengkapan(isian, kurang)}
          pesan={pesan}
          memproses={memproses}
          onUbah={atur}
          onBatal={{
            berubah,
            jalankan: () => {
              mulaiDari(awal);
              onTutup();
            },
          }}
        />
      </div>
    </form>
  );
}
