import { useState, type ReactNode } from "react";
import { DialogAlasan } from "@/components/shared/DialogAlasan";
import type { TriageLevel } from "@/lib/data";
import { BATAS_ALASAN_KOREKSI, type KoreksiObservasiInput, type ObservationDTO, type ObservationInput, type RingkasVitalDTO } from "@/lib/schemas/observation";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { DialogTandaVital } from "./DialogTandaVital";
import { FormTandaVital } from "./FormTandaVital";
import { isianDari } from "./isianVital";
import { JadwalObservasi } from "./JadwalObservasi";
import { KartuTerkini } from "./KartuTerkini";
import { RiwayatVital } from "./RiwayatVital";

interface Props {
  kunjunganId: string;
  triase?: TriageLevel;
  ringkas: RingkasVitalDTO;
  riwayat: readonly ObservationDTO[];
  kakiRiwayat?: ReactNode;
  onCatat?: (isi: ObservationInput) => Promise<ObservationDTO>;
  onKoreksi?: (observasiId: string, isi: KoreksiObservasiInput) => Promise<unknown>;
}

interface Target {
  aksi: "koreksi" | "batal";
  baris: ObservationDTO;
}

export function TampilanTandaVital({ kunjunganId, triase, ringkas, riwayat, kakiRiwayat, onCatat, onKoreksi }: Props) {
  const [target, setTarget] = useState<Target | null>(null);
  const { acuan, terkini, terakhir } = ringkas;
  const sebutan = target ? `Catatan ${waktuSingkat(target.baris.waktuObservasi)} oleh ${target.baris.perawat}` : "";
  const tutup = () => setTarget(null);

  return (
    <div data-accent="emerald" className="@container space-y-3">
      {triase && <JadwalObservasi triase={triase} terakhirAt={terakhir?.waktuObservasi ?? null} />}
      <KartuTerkini ringkas={ringkas} />
      {onCatat && <FormTandaVital kunjunganId={kunjunganId} acuan={acuan} terkini={terkini} onCatat={onCatat} />}
      <RiwayatVital
        riwayat={riwayat}
        acuan={acuan}
        aksi={onKoreksi ? { onKoreksi: (baris) => setTarget({ aksi: "koreksi", baris }), onBatalkan: (baris) => setTarget({ aksi: "batal", baris }) } : null}
        kaki={kakiRiwayat}
      />
      {target?.aksi === "koreksi" && onKoreksi && (
        <DialogTandaVital
          judul="Koreksi tanda vital"
          deskripsi={`${sebutan}. Nilai lama tetap terlihat di riwayat.`}
          awal={isianDari(target.baris)}
          acuan={acuan}
          terkini={terkini}
          koreksi
          onSimpan={async (pengganti, alasan) => {
            await onKoreksi(target.baris.id, { alasan, pengganti });
            toast.success("Koreksi tersimpan", sebutan);
          }}
          onTutup={tutup}
        />
      )}
      {target?.aksi === "batal" && onKoreksi && (
        <DialogAlasan
          judul="Batalkan catatan ini?"
          deskripsi={`${sebutan}. Catatannya tetap terlihat di riwayat dengan tanda batal, tetapi tidak dipakai lagi.`}
          simpan="Batalkan catatan"
          maks={BATAS_ALASAN_KOREKSI}
          onKirim={async (alasan) => {
            await onKoreksi(target.baris.id, { alasan, pengganti: null });
            toast.success("Catatan dibatalkan", sebutan);
          }}
          onTutup={tutup}
        />
      )}
    </div>
  );
}
