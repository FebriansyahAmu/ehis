import type { ReactNode } from "react";
import type { TriageLevel } from "@/lib/data";
import type { ObservationDTO, ObservationInput, RingkasVitalDTO } from "@/lib/schemas/observation";
import { FormTandaVital } from "./FormTandaVital";
import { JadwalObservasi } from "./JadwalObservasi";
import { KartuTerkini } from "./KartuTerkini";
import { KoreksiCatatan, type KirimKoreksi } from "./KoreksiCatatan";
import { RiwayatVital } from "./RiwayatVital";
import { useTargetKoreksi } from "./useTargetKoreksi";

interface Props {
  kunjunganId: string;
  triase?: TriageLevel;
  ringkas: RingkasVitalDTO;
  riwayat: readonly ObservationDTO[];
  kakiRiwayat?: ReactNode;
  onCatat?: (isi: ObservationInput, jamIsian: string | null) => Promise<ObservationDTO>;
  onKoreksi?: KirimKoreksi;
}

export function TampilanTandaVital({ kunjunganId, triase, ringkas, riwayat, kakiRiwayat, onCatat, onKoreksi }: Props) {
  const { target, aksi, tutup } = useTargetKoreksi();
  const { acuan, terkini, terakhir } = ringkas;

  return (
    <div data-accent="emerald" className="@container space-y-3">
      {triase && <JadwalObservasi triase={triase} terakhirAt={terakhir?.waktuObservasi ?? null} />}
      <KartuTerkini ringkas={ringkas} />
      {onCatat && <FormTandaVital kunjunganId={kunjunganId} acuan={acuan} terkini={terkini} onCatat={onCatat} />}
      <RiwayatVital riwayat={riwayat} acuan={acuan} aksi={onKoreksi ? aksi : null} kaki={kakiRiwayat} />
      {target && onKoreksi && <KoreksiCatatan target={target} acuan={acuan} terkini={terkini} onKoreksi={onKoreksi} onTutup={tutup} />}
    </div>
  );
}
