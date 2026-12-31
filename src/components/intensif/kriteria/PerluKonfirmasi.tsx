import { useCallback } from "react";
import { BadgeCheck, PhoneCall } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useSession } from "@/contexts/SessionContext";
import { useAksi } from "@/hooks/useAksi";
import { useMuat } from "@/hooks/useMuat";
import { useSaat } from "@/hooks/useSaat";
import { getPenilaianIntensif, konfirmasiPenilaianIntensif } from "@/lib/api/intensif/penilaian";
import type { PenilaianIntensifDTO } from "@/lib/schemas/intensif/penilaian";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { lewatWaktu, menungguSaya, tulisKeputusan } from "./isianPenilaian";

export function PerluKonfirmasi({ kunjunganId, riwayat, onBerubah, className }: {
  kunjunganId: string;
  riwayat: readonly PenilaianIntensifDTO[];
  onBerubah: () => Promise<void>;
  className?: string;
}) {
  const { session } = useSession();
  const { memproses, galat, jalankan } = useAksi();
  const saat = useSaat();
  const daftar = riwayat.filter((p) => menungguSaya(p, session?.pegawaiId));
  if (daftar.length === 0) return null;

  async function konfirmasi(penilaian: PenilaianIntensifDTO) {
    await konfirmasiPenilaianIntensif(kunjunganId, penilaian.id);
    toast.success("Penilaian dikonfirmasi", tulisKeputusan(penilaian));
    await onBerubah();
  }

  return (
    <section aria-label="Penilaian yang menunggu konfirmasi Anda" className={cn("rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200 ring-inset", className)}>
      <h3 className="flex items-center gap-2 text-xs font-semibold text-amber-950">
        <PhoneCall aria-hidden="true" className="size-3.5 shrink-0" />
        {daftar.length} penilaian intensif menunggu konfirmasi Anda
      </h3>
      <ul className="mt-1.5 space-y-2">
        {daftar.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <p className="min-w-0 flex-1 basis-56 text-xs/relaxed text-slate-900">
              <span className="font-medium">{p.ruanganNama}: {tulisKeputusan(p)}</span>
              <span className="block text-[11px] text-slate-700 tabular-nums">
                {waktuSingkat(p.dinilaiAt)}, dinilai {p.penilai}
                {lewatWaktu(p, saat) && <span className="font-semibold text-rose-800">. Sudah lewat 24 jam</span>}
              </span>
            </p>
            <Button
              type="button"
              variant="outline"
              size="xs"
              aria-disabled={memproses}
              aria-label={`Konfirmasi: ${tulisKeputusan(p)}, ${waktuSingkat(p.dinilaiAt)}`}
              onClick={() => void jalankan(() => konfirmasi(p))}
              className={cn(SENTUH, "shrink-0 bg-white")}
            >
              {memproses ? <Spinner aria-hidden="true" /> : <BadgeCheck aria-hidden="true" />} Benar, konfirmasi
            </Button>
          </li>
        ))}
      </ul>
      <p role="alert" className="mt-1.5 text-[11px] text-rose-800 empty:hidden">{galat}</p>
    </section>
  );
}

export function PerluKonfirmasiDokter({ kunjunganId }: { kunjunganId: string }) {
  const { data, muat } = useMuat(useCallback((signal: AbortSignal) => getPenilaianIntensif(kunjunganId, signal), [kunjunganId]));
  return data && <PerluKonfirmasi kunjunganId={kunjunganId} riwayat={data.riwayat} onBerubah={muat} className="mb-4" />;
}
