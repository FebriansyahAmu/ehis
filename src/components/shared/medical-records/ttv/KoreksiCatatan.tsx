import { DialogAlasan } from "@/components/shared/DialogAlasan";
import { BATAS_ALASAN_KOREKSI, type AcuanVital, type KoreksiObservasiInput, type ObservationInput } from "@/lib/schemas/observation";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import type { VitalTerkini } from "@/lib/vital/terkini";
import { ISIAN_PANTAU } from "../pantau/IsianLembarPantau";
import { isianPantauDari } from "../pantau/isianPantau";
import { DialogTandaVital, ISIAN_VITAL } from "./DialogTandaVital";
import { isianDari } from "./isianVital";
import type { TargetKoreksi } from "./useTargetKoreksi";

export type KirimKoreksi = (observasiId: string, isi: KoreksiObservasiInput) => Promise<unknown>;

export function KoreksiCatatan({ target: { aksi, baris }, acuan, terkini, onKoreksi, onTutup }: {
  target: TargetKoreksi;
  acuan: AcuanVital;
  terkini: VitalTerkini | null;
  onKoreksi: KirimKoreksi;
  onTutup: () => void;
}) {
  const sebutan = `Catatan ${waktuSingkat(baris.waktuObservasi)} oleh ${baris.perawat}`;

  if (aksi === "batal") {
    return (
      <DialogAlasan
        judul="Batalkan catatan ini?"
        deskripsi={`${sebutan}. Catatannya tetap terlihat di riwayat dengan tanda batal, tetapi tidak dipakai lagi.`}
        simpan="Batalkan catatan"
        maks={BATAS_ALASAN_KOREKSI}
        onKirim={async (alasan) => {
          await onKoreksi(baris.id, { alasan, pengganti: null });
          toast.success("Catatan dibatalkan", sebutan);
        }}
        onTutup={onTutup}
      />
    );
  }

  const dialog = {
    deskripsi: `${sebutan}. Nilai lama tetap terlihat di riwayat.`,
    acuan,
    terkini,
    koreksi: true,
    onSimpan: async (pengganti: ObservationInput, alasan: string) => {
      await onKoreksi(baris.id, { alasan, pengganti });
      toast.success("Koreksi tersimpan", sebutan);
    },
    onTutup,
  };
  return baris.pantau
    ? <DialogTandaVital {...dialog} jenis={ISIAN_PANTAU} judul="Koreksi pengukuran" awal={isianPantauDari(baris)} />
    : <DialogTandaVital {...dialog} jenis={ISIAN_VITAL} judul="Koreksi tanda vital" awal={isianDari(baris)} />;
}
