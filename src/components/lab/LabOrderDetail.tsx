"use client";

import { BingkaiRekamMedis } from "@/components/shared/rekam-medis/BingkaiRekamMedis";
import { LayarMuatan } from "@/components/shared/rekam-medis/LayarMuatan";
import LabOrderHeader from "./LabOrderHeader";
import LabOrderTabs from "./LabOrderTabs";
import { useOrderLab } from "./useOrderLab";

const ASAL = { href: "/ehis-care/laboratorium", label: "Kembali ke Laboratorium" };

export default function LabOrderDetail({ id }: { id: string }) {
  const { data, galat, muat } = useOrderLab(id);

  return (
    <LayarMuatan nama="Order lab" asal={ASAL} isi={data?.order} galat={galat} onUlang={() => void muat()}>
      {(order) => (
        <BingkaiRekamMedis patient={{ name: order.namaPasien, noRM: order.noRM }}>
          <LabOrderHeader order={order} />
          <LabOrderTabs order={order} onRefresh={muat} />
        </BingkaiRekamMedis>
      )}
    </LayarMuatan>
  );
}
