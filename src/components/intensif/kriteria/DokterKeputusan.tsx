import { Stethoscope } from "lucide-react";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import { useDokterKunjungan, type DaftarDokter } from "@/components/shared/dokter/useDokterKunjungan";
import { Medan } from "@/components/shared/Medan";
import type { PenilaianStateDTO } from "@/lib/schemas/intensif/penilaian";

export interface DokterDipilih {
  pegawaiId: string;
  nama: string;
}

interface Props {
  awalan: string;
  dokterSendiri: PenilaianStateDTO["dokterSendiri"];
  dokter: DokterDipilih | null;
  galat?: string;
  onPilih: (dokter: DokterDipilih) => void;
}

export function DokterKeputusan({ awalan, daftar, dokterSendiri, dokter, galat, onPilih }: Props & { daftar: DaftarDokter }) {
  if (dokterSendiri) {
    return (
      <p className="flex items-start gap-1.5 text-[11px]/relaxed text-slate-700">
        <Stethoscope aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-slate-500" />
        <span>Disimpan sebagai keputusan <span className="font-medium text-slate-900">{dokterSendiri.nama}</span></span>
      </p>
    );
  }
  const id = `${awalan}-dokter`;
  return (
    <BagianMedan awalan={awalan} medan="dokterPegawaiId">
      <Medan id={id} label="Dokter yang memutuskan" galat={galat} ket="Dokter ini diminta mengonfirmasi dalam 24 jam">
        {(atribut) => (
          <PilihDokter
            id={id}
            daftar={daftar}
            pegawaiId={dokter?.pegawaiId ?? ""}
            nama={dokter?.nama ?? ""}
            onPilih={({ pegawaiId, nama }) => onPilih({ pegawaiId, nama })}
            salah={!!galat}
            describedBy={atribut["aria-describedby"]}
          />
        )}
      </Medan>
    </BagianMedan>
  );
}

export function DokterKeputusanKunjungan({ kunjunganId, ...props }: Props & { kunjunganId: string }) {
  return <DokterKeputusan {...props} daftar={useDokterKunjungan(props.dokterSendiri ? null : kunjunganId)} />;
}
