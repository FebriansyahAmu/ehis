"use client";

import { useState } from "react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { TombolLanjut } from "@/components/shared/daftar/TombolLanjut";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/contexts/SessionContext";
import { adalahUuid, uuidBaru } from "@/lib/core/uuid";
import type { RITTVRecord, TriageLevel } from "@/lib/data";
import { keVital, type ObservationDTO, type ObservationInput, type RingkasVitalDTO } from "@/lib/schemas/observation";
import { jamLokal, localInputToIso, localYmd } from "@/lib/time/localTime";
import { susunTerkini } from "@/lib/vital/terkini";
import { TampilanTandaVital } from "./TampilanTandaVital";
import { catatTandaVital, koreksiTandaVital, useTandaVital } from "./useTandaVital";

interface Props {
  kunjunganId: string;
  contoh?: RITTVRecord[];
  triage?: TriageLevel;
}

const TANPA_ACUAN: RingkasVitalDTO["acuan"] = { kelompok: null, umurTahun: null };

function TandaVitalTersimpan({ kunjunganId, triage }: Omit<Props, "contoh">) {
  const { can } = useSession();
  const { ringkasan, riwayat } = useTandaVital(kunjunganId);
  const { ringkas } = ringkasan;
  const { daftar } = riwayat;
  const galat = ringkasan.galat ?? riwayat.galat;

  function muatUlang() {
    void ringkasan.muat();
    void riwayat.muat();
  }

  return (
    <div className="space-y-3">
      <GalatMuatan sebutan="Tanda vital" adaData={!!ringkas && !!daftar} galat={galat} onUlang={muatUlang} />
      {(!ringkas || !daftar) && !galat && <Skeleton className="h-96 rounded-xl" />}
      {ringkas && daftar && (
        <TampilanTandaVital
          kunjunganId={kunjunganId}
          triase={triage}
          ringkas={ringkas}
          riwayat={daftar.items}
          kakiRiwayat={daftar.cursor && <div className="mt-3"><TombolLanjut kosong={false} menambah={riwayat.menambah} onMuat={() => void riwayat.muatLagi()} /></div>}
          onCatat={can("clinical.rekammedis", "create") ? (isi, jamIsian) => catatTandaVital(kunjunganId, isi, jamIsian) : undefined}
          onKoreksi={can("clinical.rekammedis", "update") ? (id, isi) => koreksiTandaVital(kunjunganId, id, isi) : undefined}
        />
      )}
    </div>
  );
}

const TETAP_CONTOH = { authorUserId: null, mengoreksiId: null, ditarik: null, pantau: null };

const dariContoh = (kunjunganId: string, c: RITTVRecord): ObservationDTO => {
  const waktuObservasi = localInputToIso(`${c.tanggal}T${c.jam}`) ?? c.tanggal;
  return { ...TETAP_CONTOH, ...c, kunjunganId, tidakDinilai: {}, waktuObservasi, createdAt: waktuObservasi };
};

function dariIsian(kunjunganId: string, isi: ObservationInput, perawat: string): ObservationDTO {
  const waktuObservasi = localInputToIso(isi.waktuObservasi) ?? new Date().toISOString();
  return {
    ...TETAP_CONTOH,
    id: uuidBaru(),
    kunjunganId,
    tanggal: localYmd(waktuObservasi),
    jam: jamLokal(waktuObservasi),
    shift: null,
    perawat,
    vitalSigns: keVital(isi),
    statusKesadaran: isi.statusKesadaran,
    tidakDinilai: isi.tidakDinilai,
    waktuObservasi,
    createdAt: waktuObservasi,
  };
}

function TandaVitalContoh({ kunjunganId, contoh = [], triage }: Props) {
  const { session } = useSession();
  const [riwayat, setRiwayat] = useState(() => contoh.map((c) => dariContoh(kunjunganId, c)));

  async function catat(isi: ObservationInput): Promise<ObservationDTO> {
    const baru = dariIsian(kunjunganId, isi, session?.namaTampil ?? "");
    setRiwayat((lama) => [baru, ...lama].toSorted((a, b) => b.waktuObservasi.localeCompare(a.waktuObservasi)));
    return baru;
  }

  return (
    <TampilanTandaVital
      kunjunganId={kunjunganId}
      triase={triage}
      ringkas={{ acuan: TANPA_ACUAN, terkini: susunTerkini(riwayat), pertama: riwayat.at(-1) ?? null, terakhir: riwayat[0] ?? null, jumlah: riwayat.length }}
      riwayat={riwayat}
      onCatat={catat}
    />
  );
}

export function TTVKunjungan(props: Props) {
  return adalahUuid(props.kunjunganId) ? <TandaVitalTersimpan kunjunganId={props.kunjunganId} triage={props.triage} /> : <TandaVitalContoh {...props} />;
}
