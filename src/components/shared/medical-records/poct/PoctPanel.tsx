import { useState } from "react";
import { Plus } from "lucide-react";
import { DialogAlasan } from "@/components/shared/DialogAlasan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/contexts/SessionContext";
import { BATAS_POCT, type PoctDTO } from "@/lib/schemas/lab/poct";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { DaftarPoct } from "./DaftarPoct";
import { FormPoct } from "./FormPoct";
import { usePoct } from "./usePoct";

export function PoctPanel({ kunjunganId, dokter }: { kunjunganId: string; dokter: string }) {
  const { session, can } = useSession();
  const { data, galat, muat, catat, batalkan } = usePoct(kunjunganId);
  const [mencatat, setMencatat] = useState(false);
  const [target, setTarget] = useState<PoctDTO | null>(null);
  const bolehCatat = can("clinical.tindakan", "create");

  async function batal(id: string, alasan: string) {
    await batalkan(id, alasan);
    toast.success("Hasil POCT dibatalkan");
  }

  return (
    <section data-accent="sky" aria-labelledby="judul-poct" className="@container space-y-3 rounded-xl bg-white px-4 py-3 shadow-xs ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <h3 id="judul-poct" className="text-sm font-semibold text-slate-900">Pemeriksaan di ruangan (POCT)</h3>
          <p className="text-[11px] text-slate-600">Dikerjakan di samping pasien dengan alat ruangan, tanpa mengirim sampel ke Laboratorium.</p>
        </div>
        {bolehCatat && !mencatat && (
          <Button type="button" size="xs" className={SENTUH} disabled={!data || data.tes.length === 0} onClick={() => setMencatat(true)}>
            <Plus aria-hidden="true" />
            Catat hasil
          </Button>
        )}
      </div>
      <GalatMuatan sebutan="Hasil POCT" adaData={!!data} galat={galat} onUlang={() => void muat()} />
      {!data && !galat && <Skeleton className="h-16 w-full" />}
      {data?.tes.length === 0 && <p className="text-[11px] text-amber-900">Belum ada pemeriksaan yang ditandai POCT di Katalog Laboratorium.</p>}
      {data && mencatat && (
        <FormPoct data={data} petugas={session?.namaTampil ?? ""} tujuanLapor={dokter || "dokter penanggung jawab"} onCatat={catat} onTutup={() => setMencatat(false)} />
      )}
      {data && <DaftarPoct hasil={data.hasil} onBatal={setTarget} />}
      {target && (
        <DialogAlasan
          judul="Batalkan hasil ini?"
          deskripsi={`${target.nama}, ${waktuSingkat(target.waktu)}. Hasilnya tetap terlihat dengan tanda batal dan tidak ditagihkan.`}
          simpan="Batalkan hasil"
          maks={BATAS_POCT.alasan}
          onKirim={(alasan) => batal(target.id, alasan)}
          onTutup={() => setTarget(null)}
        />
      )}
    </section>
  );
}
