"use client";

import { useCallback } from "react";
import { PackageOpen } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { useKirimanTersimpan } from "@/hooks/useKirimanTersimpan";
import { useMuat } from "@/hooks/useMuat";
import { batalkanPengembalian, getPengembalian } from "@/lib/api/pengembalian/pengembalian";
import { adalahUuid } from "@/lib/core/uuid";
import type { PengembalianKunjunganDTO } from "@/lib/schemas/pengembalian/pengembalian";
import { toast } from "@/lib/ui/toastStore";
import { FormKembali } from "./FormKembali";
import { DRAF_KEMBALI } from "./isianKembali";
import { RiwayatKembali } from "./RiwayatKembali";

const TANPA_DATA: PengembalianKunjunganDTO = { dokumen: [], bisaDikembalikan: [] };

export default function PengembalianPane({ kunjunganId }: { kunjunganId: string }) {
  const can = useCan();
  const ambil = useCallback(
    async (signal: AbortSignal) => (adalahUuid(kunjunganId) ? getPengembalian(kunjunganId, signal) : TANPA_DATA),
    [kunjunganId],
  );
  const { data, galat, memuat, muat } = useMuat(ambil);
  useKirimanTersimpan({ draf: DRAF_KEMBALI, subjek: kunjunganId, nama: "Pengembalian obat" }, (id) => !!data?.dokumen.some((d) => d.id === id));

  async function batalkan(id: string) {
    await batalkanPengembalian(kunjunganId, id);
    toast.success("Pengembalian dibatalkan");
    await muat();
  }

  return (
    <div data-accent="emerald" className="@container space-y-3">
      <GalatMuatan sebutan="Pengembalian obat" adaData={!!data} galat={galat} onUlang={() => void muat()} />
      {!data && memuat && <Skeleton className="h-48 rounded-xl" />}
      {data && (
        <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:items-start">
          {data.bisaDikembalikan.length > 0 && can("clinical.pengembalian", "create")
            ? <FormKembali kunjunganId={kunjunganId} obat={data.bisaDikembalikan} onTersimpan={() => void muat()} />
            : (
              <Empty className="rounded-xl bg-white py-10 ring-1 ring-slate-200">
                <EmptyHeader>
                  <EmptyMedia variant="icon"><PackageOpen aria-hidden="true" /></EmptyMedia>
                  <EmptyTitle className="text-sm">Belum ada obat yang bisa dikembalikan</EmptyTitle>
                  <EmptyDescription className="text-xs">Obat muncul di sini sesudah Farmasi menyerahkannya untuk pasien ini.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          <RiwayatKembali dokumen={data.dokumen} onBatal={batalkan} />
        </div>
      )}
    </div>
  );
}
