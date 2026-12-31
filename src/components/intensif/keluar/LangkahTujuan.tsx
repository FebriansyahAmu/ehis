import { useCallback } from "react";
import { ArrowUpRight } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { AjukanMutasiForm } from "@/components/shared/medical-records/mutasi/AjukanMutasiForm";
import { ALASAN_MEMBAIK, lokasiLabel } from "@/components/shared/medical-records/mutasi/mutasiUi";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAksi } from "@/hooks/useAksi";
import { useMuat } from "@/hooks/useMuat";
import { ajukanMutasi, getMutasiOpsi, type AjukanMutasiInput, type MutasiStateDTO } from "@/lib/api/mutasi";
import { keluarIntensif } from "@/lib/intensif/keluar";
import { toast } from "@/lib/ui/toastStore";
import type { BukaTab } from "./tabTujuan";

interface Props {
  kunjunganId: string;
  mutasi: MutasiStateDTO;
  onTersimpan: () => Promise<void>;
  onBukaTab: BukaTab;
}

export function LangkahTujuan({ kunjunganId, mutasi, onTersimpan, onBukaTab }: Props) {
  const { pending } = mutasi;
  if (pending?.keluarIntensif) {
    return <p className="p-4 text-xs/relaxed text-slate-700">Bed sudah dipesan. Untuk mengganti tujuan, batalkan dulu di langkah Serah terima.</p>;
  }
  if (pending) {
    return (
      <div className="flex flex-col items-start gap-2 p-4">
        <Catatan nada="amber">Pasien masih menunggu pindah ke {lokasiLabel(pending.ke)}. Selesaikan atau batalkan dulu sebelum memilih tujuan keluar.</Catatan>
        <Button type="button" variant="outline" size="xs" onClick={() => onBukaTab("mutasi")} className={SENTUH}>Buka Mutasi<ArrowUpRight aria-hidden="true" /></Button>
      </div>
    );
  }
  return <PilihTujuan kunjunganId={kunjunganId} mutasi={mutasi} onTersimpan={onTersimpan} />;
}

function PilihTujuan({ kunjunganId, mutasi: { lokasi, unit }, onTersimpan }: Omit<Props, "onBukaTab">) {
  const { memproses, galat: galatAju, jalankan } = useAksi();
  const { data: opsi, galat, muat } = useMuat(useCallback((signal: AbortSignal) => getMutasiOpsi(kunjunganId, signal), [kunjunganId]));

  async function ajukan(input: AjukanMutasiInput) {
    const { ke } = await ajukanMutasi(kunjunganId, input);
    toast.success(ke.bedKode ? "Bed tujuan dipesan" : "Permintaan pindah dikirim", lokasiLabel(ke));
    await onTersimpan();
  }

  if (!opsi) {
    return (
      <div className="p-4">
        {galat
          ? <GalatSederhana judul="Ruangan tujuan tidak bisa dimuat" pesan={galat} onUlang={() => void muat()} />
          : <Skeleton aria-label="Memuat ruangan tujuan" className="h-56 rounded-xl" />}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 bg-slate-50/70 p-3 sm:p-4">
      <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900 empty:hidden">{galatAju}</p>
      <AjukanMutasiForm
        rooms={opsi.rooms.filter(({ kelas }) => keluarIntensif(lokasi.kelas, kelas))}
        lokasi={lokasi}
        unit={unit}
        judul="Pilih ruangan dan bed tujuan"
        alasanAwal={ALASAN_MEMBAIK}
        busy={memproses}
        onSubmit={(input) => void jalankan(() => ajukan(input)).then((terkirim) => !terkirim && void muat())}
      />
    </div>
  );
}
