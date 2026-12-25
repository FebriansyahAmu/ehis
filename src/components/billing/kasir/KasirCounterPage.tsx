"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LayarMemuat } from "@/components/layout/LayarMemuat";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { useAksi } from "@/hooks/useAksi";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { gantiParamUrl, useTabUrl } from "@/hooks/useParamUrl";
import {
  closeShift, openShift, recordSetoran,
  type CloseShiftInput, type OpenShiftInput, type SetoranInput, type ShiftBoardDTO,
} from "@/lib/api/billing/shift";
import { totalShiftNonTunai, type KasirShift } from "@/lib/billing/kasirShiftMock";
import type { KwitansiContext } from "@/lib/billing/kwitansiContext";
import KwitansiPrintModal from "../invoice/modals/KwitansiPrintModal";
import { lupakanDaftarKasir } from "./daftarKasir";
import DashboardPanel from "./DashboardPanel";
import DepositAwalPanel from "./deposit/DepositAwalPanel";
import EmptyShiftState from "./EmptyShiftState";
import KasirHero from "./KasirHero";
import KasirTabs, { TAB_KASIR } from "./KasirTabs";
import { BAYAR_AWAL, DEPOSIT_AWAL, INGATAN_BAYAR, INGATAN_DEPOSIT, tautanBayar } from "./layarKasir";
import BukaShiftModal from "./modals/BukaShiftModal";
import { buangTutupSelain } from "./modals/isianTutup";
import LaporanKasShiftModal from "./modals/LaporanKasShiftModal";
import SetoranFormModal from "./modals/SetoranFormModal";
import SetoranSlipPrintModal from "./modals/SetoranSlipPrintModal";
import TutupShiftModal from "./modals/TutupShiftModal";
import { INGATAN_KASIR, muatKasir, susunPapan, type DataKasir, type PapanShift } from "./muatKasir";
import type { PembayaranTercatat } from "./pembayaran/catatPembayaran";
import QuickBayarPanel from "./quick/QuickBayarPanel";
import type { ShiftRowAction } from "./RecentShiftsTable";
import type { ShiftKpiAgg } from "./ShiftKPIStrip";

const KUNCI = "kasir";
const WAKTU = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

interface AksiShift {
  aksi: ShiftRowAction;
  shift: KasirShift;
}

const ringkasHariIni = ({ hariIni, terbuka }: DataKasir): ShiftKpiAgg => ({
  totalTransaksi: hariIni?.totalTransaksi ?? 0,
  totalTunai: hariIni?.byMetode.Tunai ?? 0,
  totalNonTunai: hariIni ? totalShiftNonTunai(hariIni.byMetode) : 0,
  totalRefund: hariIni?.totalRefund ?? 0,
  countersAktif: terbuka.length,
});

export default function KasirCounterPage() {
  const { data, terkini, galat, memuat, segar, muat, ganti } = useMuatIngat(INGATAN_KASIR, KUNCI, muatKasir);

  if (!data) {
    if (!galat) return <LayarMemuat />;
    return (
      <div className="p-6">
        <GalatSederhana judul="Data kasir belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />
      </div>
    );
  }
  return (
    <LayarKasir
      data={data}
      galat={galat}
      terbaru={segar && !memuat && !galat}
      muat={muat}
      onPapan={(papan) => ganti({ ...(terkini.current ?? data), ...papan })}
    />
  );
}

function LayarKasir({
  data, galat, terbaru, muat, onPapan,
}: {
  data: DataKasir;
  galat: string | null;
  terbaru: boolean;
  muat: () => Promise<void>;
  onPapan: (papan: PapanShift) => void;
}) {
  const { aktif, terbuka, tertutup, menungguDeposit, terakhir, gagal } = data;
  const alamat = useSearchParams();
  const [tautan] = useState(() => tautanBayar(alamat));
  const [tab, gantiTab] = useTabUrl(TAB_KASIR);
  const [bayar, setBayar] = useNilaiIngat(INGATAN_BAYAR, KUNCI, BAYAR_AWAL, tautan && { cari: "", pilihan: tautan });
  const [deposit, setDeposit] = useNilaiIngat(INGATAN_DEPOSIT, KUNCI, DEPOSIT_AWAL);
  const [modal, setModal] = useState<"buka" | "tutup" | null>(null);
  const [kwitansi, setKwitansi] = useState<KwitansiContext | null>(null);
  const [aksiShift, setAksiShift] = useState<AksiShift | null>(null);
  const setoran = useAksi();
  const [waktu] = useState(() => WAKTU.format(new Date()));

  useEffect(() => {
    if (tautan) gantiParamUrl({ tab: "quick", invoice: null, mode: null });
  }, [tautan]);

  useEffect(() => {
    if (terbaru) buangTutupSelain(aktif?.id);
  }, [terbaru, aktif?.id]);

  async function ubahPapan(ubah: Promise<ShiftBoardDTO>): Promise<PapanShift> {
    try {
      const papan = susunPapan(await ubah);
      onPapan(papan);
      return papan;
    } finally {
      void muat();
    }
  }

  const bukaShift = async (input: OpenShiftInput) => void (await ubahPapan(openShift(input)));
  const tutupShift = async (id: string, input: CloseShiftInput) => void (await ubahPapan(closeShift(id, input)));

  const catatSetoran = (id: string, input: SetoranInput) =>
    setoran.jalankan(async () => {
      const papan = await ubahPapan(recordSetoran(id, input));
      const shift = papan.tertutup.find((s) => s.id === id);
      setAksiShift(shift?.setoran ? { aksi: "setoran-slip", shift } : null);
    });

  function sesudahTercatat({ kwitansi: terbit }: PembayaranTercatat) {
    lupakanDaftarKasir();
    setKwitansi(terbit);
    void muat();
  }

  const shiftUntuk = (aksi: ShiftRowAction) => (aksiShift?.aksi === aksi ? aksiShift.shift : null);

  return (
    <div data-accent="amber" className="flex h-full min-h-0 flex-col bg-slate-50/60">
      <KasirHero
        timestamp={waktu}
        shiftId={aktif?.id}
        onBukaShift={() => setModal("buka")}
        onTutupShift={() => setModal("tutup")}
      />
      <KasirTabs active={tab} onChange={gantiTab} hasActiveShift={!!aktif} counts={{ deposit: aktif ? menungguDeposit : undefined }} />

      <div className="relative min-h-0 flex-1 overflow-y-auto px-6 pt-5 pb-6">
        {(galat || gagal.length > 0) && (
          <GalatSederhana
            judul="Sebagian data belum terbaru"
            pesan={galat ?? `Belum bisa dimuat: ${gagal.join(", ")}.`}
            onUlang={() => void muat()}
            className="mb-4"
          />
        )}

        {tab === "dashboard" && (
          <DashboardPanel
            activeShift={aktif}
            recents={tertutup}
            shifts={terbuka}
            excludeKasir={aktif?.kasirNama ?? ""}
            kpi={ringkasHariIni(data)}
            onBukaShift={() => setModal("buka")}
            onTutupShift={() => setModal("tutup")}
            onShiftAction={(aksi, shift) => setAksiShift({ aksi, shift })}
          />
        )}
        {tab === "quick" &&
          (aktif ? (
            <QuickBayarPanel
              shift={aktif}
              terakhir={terakhir}
              layar={bayar}
              onLayar={setBayar}
              onTercatat={sesudahTercatat}
              onGagal={() => void muat()}
              onCetak={setKwitansi}
            />
          ) : (
            <EmptyShiftState
              variant="quick"
              note={bayar.pilihan ? "Tagihan yang Anda pilih langsung terbuka sesudah shift dibuka." : undefined}
              onBukaShift={() => setModal("buka")}
            />
          ))}
        {tab === "deposit" &&
          (aktif ? (
            <DepositAwalPanel
              shiftId={aktif.id}
              layar={deposit}
              onLayar={setDeposit}
              onTercatat={sesudahTercatat}
              onGagal={() => void muat()}
            />
          ) : (
            <EmptyShiftState variant="deposit" onBukaShift={() => setModal("buka")} />
          ))}
      </div>

      <BukaShiftModal open={modal === "buka"} shifts={terbuka} onClose={() => setModal(null)} onOpenShift={bukaShift} />
      <TutupShiftModal
        open={modal === "tutup"}
        shift={aktif}
        terbaru={terbaru}
        galatMuat={galat}
        onMuat={() => void muat()}
        onClose={() => setModal(null)}
        onTutupShift={tutupShift}
      />
      <KwitansiPrintModal
        open={kwitansi !== null}
        detail={kwitansi?.detail ?? null}
        payment={kwitansi?.payment ?? null}
        onClose={() => setKwitansi(null)}
      />
      <LaporanKasShiftModal open={!!shiftUntuk("laporan")} shift={shiftUntuk("laporan")} onClose={() => setAksiShift(null)} />
      <SetoranFormModal
        open={!!shiftUntuk("setoran-form")}
        shift={shiftUntuk("setoran-form")}
        busy={setoran.memproses}
        error={setoran.galat}
        onClose={() => {
          setAksiShift(null);
          setoran.lupakanGalat();
        }}
        onSubmit={(id, input) => void catatSetoran(id, input)}
      />
      <SetoranSlipPrintModal
        open={!!shiftUntuk("setoran-slip")}
        shift={shiftUntuk("setoran-slip")}
        onClose={() => setAksiShift(null)}
      />
    </div>
  );
}
