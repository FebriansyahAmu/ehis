import { useState, type ComponentProps } from "react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Skeleton } from "@/components/ui/skeleton";
import type { RJItem } from "./rjLanding";
import { WorklistRJ, type StatusSaring } from "./WorklistRJ";

type PropsWorklist = Omit<ComponentProps<typeof WorklistRJ>, "mode" | "items" | "status" | "onStatus" | "periodeAktif">;

interface Props extends PropsWorklist {
  items: readonly RJItem[] | null;
  lebih: boolean;
  galat: string | null;
  onUlang: () => void;
}

export function BelumSelesaiRJ({ items, lebih, galat, onUlang, ...worklist }: Props) {
  const [status, setStatus] = useState<StatusSaring>("Semua");

  if (!items) {
    return galat ? (
      <GalatSederhana judul="Kunjungan hari sebelumnya belum termuat" pesan={galat} onUlang={onUlang} />
    ) : (
      <Skeleton role="status" aria-label="Memuat kunjungan hari sebelumnya" className="h-40 rounded-xl" />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {items.length > 0 && (
        <p className="max-w-prose text-xs/relaxed text-slate-600">
          Selama belum ditutup, pasiennya tidak bisa check-in lagi. Sudah diperiksa: buka rekam medisnya, lalu tekan
          Selesaikan. Tidak pernah dilayani: batalkan kunjungannya.
          {lebih && ` Yang tampil ${items.length} kunjungan terlama, sisanya muncul sesudah ini ditutup.`}
        </p>
      )}
      <WorklistRJ
        mode="belum-selesai"
        items={items}
        status={status}
        onStatus={setStatus}
        periodeAktif={false}
        {...worklist}
      />
    </div>
  );
}
