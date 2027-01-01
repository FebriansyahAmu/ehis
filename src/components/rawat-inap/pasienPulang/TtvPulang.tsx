import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { DialogTandaVital, ISIAN_VITAL } from "@/components/shared/medical-records/ttv/DialogTandaVital";
import { isianKosong } from "@/components/shared/medical-records/ttv/isianVital";
import { useRingkasVital } from "@/components/shared/medical-records/ttv/useRingkasVital";
import { catatTandaVital } from "@/components/shared/medical-records/ttv/useTandaVital";
import { ttvDariRingkas, type TtvResume } from "@/components/shared/medical-records/resumeMedik/ttvResume";
import { Button } from "@/components/ui/button";
import { useSaat } from "@/hooks/useSaat";
import { getRingkasVital, type ObservationInput, type RingkasVitalDTO } from "@/lib/api/observation";
import { toast } from "@/lib/ui/toastStore";
import { bacaVital } from "@/lib/vital/bacaan";

const JAM_MS = 3_600_000;
const LAMA_JAM = 6;

function kekurangan({ jumlah, terakhir }: RingkasVitalDTO, kini: number): string | null {
  if (!terakhir) return "Belum ada tanda vital di kunjungan ini, jadi kolom masuk dan pulang kosong.";
  if (jumlah === 1) return "Baru ada satu pengukuran, dipakai sebagai tanda vital masuk. Tanda vital pulang belum ada.";
  const umurJam = Math.floor((kini - Date.parse(terakhir.waktuObservasi)) / JAM_MS);
  if (umurJam >= LAMA_JAM) return `Pengukuran terakhir sudah ${umurJam} jam lalu. Ukur lagi menjelang pasien pulang.`;
  const belum = bacaVital(terakhir).filter(({ nilai, alasan }) => nilai === null && alasan === null).map(({ singkat }) => singkat);
  return belum.length > 0 ? `Pengukuran terakhir belum lengkap: ${belum.join(", ")}. Yang belum diukur tertulis kosong di resume.` : null;
}

export function TtvPulang({ kunjunganId, onBerubah }: { kunjunganId: string; onBerubah: (ttv: TtvResume) => void }) {
  const { ringkas } = useRingkasVital(kunjunganId);
  const [mencatat, setMencatat] = useState(false);
  const kini = useSaat();
  const pesan = ringkas && kekurangan(ringkas, kini);

  async function simpan(isi: ObservationInput) {
    await catatTandaVital(kunjunganId, isi);
    toast.success("Tanda vital tersimpan");
    void getRingkasVital(kunjunganId).then(
      (terbaru) => onBerubah(ttvDariRingkas(terbaru)),
      (e: unknown) => toast.error("Tanda vital di resume belum diperbarui", pesanGalat(e)),
    );
  }

  return (
    <>
      {pesan && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-amber-50 px-3 py-2 text-xs/relaxed text-amber-950">
          <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0 text-amber-700" />
          <p className="min-w-0 flex-1 basis-48">{pesan}</p>
          <Button type="button" variant="outline" size="xs" onClick={() => setMencatat(true)} className={`${SENTUH} border-amber-300 bg-white`}>
            Catat tanda vital
          </Button>
        </div>
      )}
      {mencatat && ringkas && (
        <DialogTandaVital
          jenis={ISIAN_VITAL}
          judul="Catat tanda vital"
          deskripsi="Tersimpan juga di tab Tanda Vital."
          awal={isianKosong()}
          acuan={ringkas.acuan}
          terkini={ringkas.terkini}
          onSimpan={simpan}
          onTutup={() => setMencatat(false)}
        />
      )}
    </>
  );
}
