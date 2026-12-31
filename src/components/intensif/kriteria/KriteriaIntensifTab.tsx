"use client";

import { useCallback, useState } from "react";
import { useCan } from "@/components/auth/Can";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { UUID_RE } from "@/components/shared/medical-records/ventilator/ventilatorUi";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { getPenilaianIntensif } from "@/lib/api/intensif/penilaian";
import type { Arah } from "@/lib/intensif/kriteria/kriteria";
import { FormPenilaian } from "./FormPenilaian";
import { arahAwal, selamaDiSini } from "./isianPenilaian";
import { KepalaPenilaian } from "./KepalaPenilaian";
import { PerluKonfirmasi } from "./PerluKonfirmasi";
import { RiwayatPenilaian } from "./RiwayatPenilaian";
import { TanpaKriteria } from "./TanpaKriteria";

export function KriteriaIntensifTab({ kunjunganId }: { kunjunganId: string }) {
  return UUID_RE.test(kunjunganId) ? <IsiTab kunjunganId={kunjunganId} /> : <Catatan>Penilaian kriteria hanya tersedia untuk kunjungan yang terdaftar.</Catatan>;
}

function IsiTab({ kunjunganId }: { kunjunganId: string }) {
  const bolehMenilai = useCan()("clinical.intensif", "create");
  const [pilihan, setPilihan] = useState<Arah | null>(null);
  const { data, galat, muat } = useMuat(useCallback((signal: AbortSignal) => getPenilaianIntensif(kunjunganId, signal), [kunjunganId]));

  if (!data) {
    return galat
      ? <GalatSederhana judul="Kriteria tidak bisa dimuat" pesan={galat} onUlang={() => void muat()} />
      : <Skeleton aria-label="Memuat kriteria intensif" className="h-96 rounded-xl" />;
  }

  const { tempat, bahan, riwayat } = data;
  const diSini = selamaDiSini(riwayat, tempat);
  const arah = pilihan ?? arahAwal(kunjunganId, diSini);

  return (
    <div data-accent="emerald" className="@container flex flex-col gap-4 text-foreground">
      {galat && <GalatSederhana judul="Data terbaru tidak bisa dimuat" pesan={galat} onUlang={() => void muat()} />}
      <PerluKonfirmasi kunjunganId={kunjunganId} riwayat={riwayat} onBerubah={muat} />
      {tempat && bahan && <KepalaPenilaian tempat={tempat} kriteria={bahan.kriteria} riwayat={diSini} arah={arah} onArah={setPilihan} />}
      {!bahan && <TanpaKriteria tempat={tempat} />}
      {bahan && (bolehMenilai
        ? (
          <FormPenilaian
            key={arah}
            kunjunganId={kunjunganId}
            arah={arah}
            bahan={bahan}
            dokterSendiri={data.dokterSendiri}
            onTersimpan={() => {
              setPilihan(arah);
              return muat();
            }}
            onMuatUlang={muat}
          />
        )
        : <Catatan>Akun Anda hanya bisa melihat penilaian yang sudah tersimpan.</Catatan>)}
      <RiwayatPenilaian riwayat={riwayat} />
    </div>
  );
}
