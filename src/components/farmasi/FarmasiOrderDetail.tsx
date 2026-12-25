"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, PackageX } from "lucide-react";
import { LayarMemuat } from "@/components/layout/LayarMemuat";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { PemilikDraf, sebutPasien } from "@/contexts/PemilikDraf";
import { useNamaTab } from "@/hooks/useNamaTab";
import { PenjagaTelaah } from "./antrean/PenjagaTelaah";
import FarmasiOrderHeader from "./FarmasiOrderHeader";
import FarmasiOrderTabs from "./FarmasiOrderTabs";
import { URL_FARMASI, bolehTanpaNomor } from "./urlResep";
import { useOrderFarmasi } from "./useOrderFarmasi";

function KembaliKeFarmasi() {
  return (
    <Button asChild variant="outline" size="xs">
      <Link href={URL_FARMASI}>
        <ArrowLeft aria-hidden="true" />
        Kembali ke Farmasi
      </Link>
    </Button>
  );
}

export default function FarmasiOrderDetail({ id }: { id: string }) {
  const params = useSearchParams();
  const { data, galat, segar, muat, gantiOrder } = useOrderFarmasi(id);
  const order = data?.order;
  useNamaTab(order?.namaPasien, order?.noRM);

  if (!data) {
    if (!galat) return <LayarMemuat />;
    return (
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-start justify-center gap-3 p-6">
        <GalatSederhana judul="Resep gagal dimuat" pesan={galat} onUlang={() => void muat()} className="w-full" />
        <KembaliKeFarmasi />
      </div>
    );
  }

  if (!order) {
    return (
      <Empty className="flex-1">
        <EmptyHeader>
          <EmptyMedia variant="icon"><PackageX aria-hidden="true" /></EmptyMedia>
          <EmptyTitle className="text-sm">Resep tidak ditemukan</EmptyTitle>
        </EmptyHeader>
        <EmptyContent><KembaliKeFarmasi /></EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <FarmasiOrderHeader order={order} />
      {galat && (
        <GalatSederhana
          judul="Gagal memperbarui, yang tampil adalah data terakhir"
          pesan={galat}
          onUlang={() => void muat()}
          className="m-3 mb-0"
        />
      )}
      <PemilikDraf value={sebutPasien({ name: order.namaPasien, noRM: order.noRM })}>
        <FarmasiOrderTabs order={order} onOrderChange={gantiOrder} onGagal={() => void muat()} />
      </PemilikDraf>
      {segar && data.tanpaNomor && !bolehTanpaNomor(params) && (
        <PenjagaTelaah resepId={order.id} antrean={data.tanpaNomor} />
      )}
    </div>
  );
}
