"use client";

import { useRef, useState } from "react";
import HasilRadiologiDialog, { type DataCetakRad } from "@/components/cetakan/hasilRadiologi/HasilRadiologiDialog";
import { DrafTerkunci } from "@/components/shared/draf/DrafTerkunci";
import { BingkaiRekamMedis } from "@/components/shared/rekam-medis/BingkaiRekamMedis";
import { LayarMuatan } from "@/components/shared/rekam-medis/LayarMuatan";
import { useSession } from "@/contexts/SessionContext";
import { useKirimanTersimpan } from "@/hooks/useKirimanTersimpan";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import RadOrderHeader from "./RadOrderHeader";
import RadOrderTabs from "./RadOrderTabs";
import { AkuisisiPane } from "./detail/AkuisisiPane";
import { RiwayatPane } from "./detail/RiwayatPane";
import { CitraPane } from "./detail/citra/CitraPane";
import { EkspertisePane } from "./detail/ekspertise/EkspertisePane";
import { ID_PENANDA_NAMA } from "./detail/ekspertise/LangkahIdentitas";
import { DRAF_AKUISISI, DRAF_EKSPERTISE, drafTertutup } from "./detail/isianRad";
import { KontrasPane } from "./detail/kontras/KontrasPane";
import type { DetailRad, TabRad } from "./detail/radDetail";
import { useOrderRad } from "./useOrderRad";
import { useRadRoster } from "./useRadRoster";
import { useRiwayatRad } from "./useRiwayatRad";

const ASAL = { href: "/ehis-care/radiologi", label: "Kembali ke Radiologi" };
const INGATAN_TAB = makeIngatan<TabRad>({ maks: 8 });

export default function RadOrderWorkspace({ id }: { id: string }) {
  const { data, galat, muat, pasang } = useOrderRad(id);

  return (
    <LayarMuatan nama="Order radiologi" asal={ASAL} isi={data?.detail} galat={galat} onUlang={() => void muat()}>
      {(detail) => (
        <BingkaiRekamMedis patient={{ name: detail.order.namaPasien, noRM: detail.order.noRM }}>
          <IsiOrder detail={detail} onSegar={muat} onUbahan={pasang} />
        </BingkaiRekamMedis>
      )}
    </LayarMuatan>
  );
}

function IsiOrder({ detail, onSegar, onUbahan }: {
  detail: DetailRad;
  onSegar: () => Promise<void>;
  onUbahan: (ubahan: Partial<DetailRad>) => void;
}) {
  const { order } = detail;
  const { session, loading: memuatSesi } = useSession();
  const roster = useRadRoster(order.id);
  const { riwayat, muat: muatRiwayat } = useRiwayatRad(order);
  const [tab, setTab] = useNilaiIngat<TabRad>(INGATAN_TAB, order.id, "laporan");
  const [bukaRiwayat, setBukaRiwayat] = useState<string | null>(null);
  const [cetak, setCetak] = useState<DataCetakRad | null>(null);
  const gulir = useRef<HTMLElement>(null);
  useKirimanTersimpan({ draf: DRAF_EKSPERTISE, subjek: order.id, nama: "Laporan" }, (id) => id === detail.hasil?.id);
  useKirimanTersimpan({ draf: DRAF_AKUISISI, subjek: order.id, nama: "Akuisisi" }, (id) => id === detail.akuisisi?.id);

  const lewatiPenugasan = Boolean(session && (session.isSuperuser || session.isGlobal));
  const ditugaskan = roster.loading || memuatSesi || !session || lewatiPenugasan || roster.isAssigned(session.pegawaiId);
  const pegawaiId = session?.pegawaiId ?? null;

  function pindah(tujuan: TabRad) {
    setTab(tujuan);
    gulir.current?.scrollTo({ top: 0 });
  }

  function keIdentitas() {
    pindah("laporan");
    requestAnimationFrame(() => document.getElementById(ID_PENANDA_NAMA)?.focus());
  }

  return (
    <>
      <RadOrderHeader detail={detail} />
      <RadOrderTabs detail={detail} active={tab} onTab={pindah} refIsi={gulir}>
        <DrafTerkunci
          draf={drafTertutup(order.status)}
          subjek={order.id}
          alasan="Order ini sudah diproses, jadi isian ini tidak bisa disimpan lagi."
          className="mb-3"
        />
        <div hidden={tab !== "laporan"}>
          <EkspertisePane
            detail={detail}
            roster={roster}
            ditugaskan={ditugaskan}
            sebelumnya={riwayat}
            onSegar={onSegar}
            onHasil={(hasil) => onUbahan({ hasil })}
            onCetak={() => { if (detail.hasil) setCetak({ order, hasil: detail.hasil }); }}
            onBukaAkuisisi={() => pindah("akuisisi")}
            onBukaKontras={() => pindah("kontras")}
            onBukaRiwayat={(orderId) => { setBukaRiwayat(orderId ?? null); pindah("riwayat"); }}
          />
        </div>
        <div hidden={tab !== "akuisisi"}>
          <AkuisisiPane detail={detail} roster={roster} ditugaskan={ditugaskan} pegawaiId={pegawaiId} onSegar={onSegar} onKeIdentitas={keIdentitas} />
        </div>
        {tab === "citra" && <CitraPane detail={detail} />}
        <div hidden={tab !== "kontras"}>
          <KontrasPane
            detail={detail}
            roster={roster}
            ditugaskan={ditugaskan}
            pegawaiId={pegawaiId}
            atasNamaAkun={lewatiPenugasan}
            onData={(kontras) => onUbahan({ kontras })}
            onKeIdentitas={keIdentitas}
            onSegar={onSegar}
          />
        </div>
        {tab === "riwayat" && (
          <RiwayatPane detail={detail} riwayat={riwayat} buka={bukaRiwayat} onBuka={setBukaRiwayat} onCetak={setCetak} onMuatUlang={() => void muatRiwayat()} />
        )}
      </RadOrderTabs>

      <HasilRadiologiDialog data={cetak} onTutup={() => setCetak(null)} />
    </>
  );
}
