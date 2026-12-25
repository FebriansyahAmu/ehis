"use client";

import { useSearchParams } from "next/navigation";
import { BingkaiRekamMedis } from "@/components/shared/rekam-medis/BingkaiRekamMedis";
import { LayarMuatan } from "@/components/shared/rekam-medis/LayarMuatan";
import { PenjagaTelaah } from "./antrean/PenjagaTelaah";
import FarmasiOrderHeader from "./FarmasiOrderHeader";
import FarmasiOrderTabs from "./FarmasiOrderTabs";
import { URL_FARMASI, bolehTanpaNomor } from "./urlResep";
import { useOrderFarmasi } from "./useOrderFarmasi";

const ASAL = { href: URL_FARMASI, label: "Kembali ke Farmasi" };

export default function FarmasiOrderDetail({ id }: { id: string }) {
  const params = useSearchParams();
  const { data, galat, segar, muat, gantiOrder } = useOrderFarmasi(id);
  const muatUlang = () => void muat();

  return (
    <LayarMuatan nama="Resep" asal={ASAL} isi={data?.order} galat={galat} onUlang={muatUlang}>
      {(order) => (
        <BingkaiRekamMedis patient={{ name: order.namaPasien, noRM: order.noRM }}>
          <FarmasiOrderHeader order={order} />
          <FarmasiOrderTabs order={order} onOrderChange={gantiOrder} onGagal={muatUlang} />
          {segar && data?.tanpaNomor && !bolehTanpaNomor(params) && (
            <PenjagaTelaah resepId={order.id} antrean={data.tanpaNomor} />
          )}
        </BingkaiRekamMedis>
      )}
    </LayarMuatan>
  );
}
