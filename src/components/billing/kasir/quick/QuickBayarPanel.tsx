"use client";

import { ArrowLeft } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { getInvoiceState } from "@/lib/api/billing/invoice";
import type { KasirShift } from "@/lib/billing/kasirShiftMock";
import type { KwitansiContext } from "@/lib/billing/kwitansiContext";
import type { ShiftPaymentLog } from "@/lib/billing/shiftPaymentsMock";
import { toast } from "@/lib/ui/toastStore";
import { invoiceStateToDetail } from "../../invoice/invoiceStateMap";
import { useKataTagihan } from "../../tagihan/useKataTagihan";
import { BAYAR_AWAL, type LayarBayar, type PilihanTagihan } from "../layarKasir";
import type { PembayaranTercatat } from "../pembayaran/catatPembayaran";
import { DRAF_BAYAR, DRAF_REFUND } from "../pembayaran/isianPembayaran";
import { IsianTertahan } from "../pembayaran/IsianTertahan";
import { HasilCari, PerluDikembalikan, SisaTerbesar } from "./DaftarBelumLunas";
import QuickSearchInput from "./QuickSearchInput";
import RecentPaymentsFeed from "./RecentPaymentsFeed";
import { TagihanTerpilih } from "./TagihanTerpilih";

interface Props {
  shift: KasirShift;
  terakhir: ShiftPaymentLog[];
  layar: LayarBayar;
  onLayar: (layar: LayarBayar) => void;
  onTercatat: (hasil: PembayaranTercatat) => void;
  onGagal: () => void;
  onCetak: (kwitansi: KwitansiContext) => void;
}

async function siapkanKwitansi({ id, invoiceId }: ShiftPaymentLog): Promise<KwitansiContext | null> {
  const detail = invoiceStateToDetail(await getInvoiceState(invoiceId));
  const payment = detail.payments.find((p) => p.id === id);
  return payment ? { detail, payment } : null;
}

export default function QuickBayarPanel({ shift, terakhir, layar, onLayar, onTercatat, onGagal, onCetak }: Props) {
  const { cari, pilihan } = layar;
  const { q } = useKataTagihan(cari);

  const pilih = (tagihan: PilihanTagihan) => onLayar({ cari, pilihan: tagihan });
  const bayar = ({ kunjunganId }: { kunjunganId: string }) => pilih({ id: kunjunganId, mode: "bayar" });
  const kembalikan = ({ kunjunganId }: { kunjunganId: string }) => pilih({ id: kunjunganId, mode: "refund" });

  function selesai(tercatat: PembayaranTercatat) {
    if (tercatat.state.sisa <= 0) onLayar(BAYAR_AWAL);
    onTercatat(tercatat);
  }

  async function cetakUlang(pembayaran: ShiftPaymentLog) {
    try {
      const kwitansi = await siapkanKwitansi(pembayaran);
      if (kwitansi) onCetak(kwitansi);
      else toast.error("Kwitansi tidak ditemukan", pembayaran.noKwitansi);
    } catch (e) {
      toast.error("Kwitansi belum bisa dibuka", pesanGalat(e));
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-3">
        <QuickSearchInput value={cari} onChange={(teks) => onLayar({ cari: teks, pilihan: null })} />

        {pilihan ? (
          <>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => onLayar({ cari, pilihan: null })}
              className={`${SENTUH} self-start`}
            >
              <ArrowLeft aria-hidden="true" /> Kembali ke daftar tagihan
            </Button>
            <TagihanTerpilih
              key={`${pilihan.mode}:${pilihan.id}`}
              pilihan={pilihan}
              shiftId={shift.id}
              onTercatat={selesai}
              onGagal={onGagal}
            />
          </>
        ) : (
          <>
            <IsianTertahan
              jenis={[DRAF_BAYAR, DRAF_REFUND]}
              onLanjut={({ kunci, subjek }) => pilih({ id: subjek, mode: kunci === DRAF_REFUND.kunci(subjek) ? "refund" : "bayar" })}
            />
            {q ? (
              <HasilCari q={q} onPilih={bayar} />
            ) : (
              <>
                <PerluDikembalikan onPilih={kembalikan} />
                <SisaTerbesar onPilih={bayar} />
              </>
            )}
          </>
        )}
      </div>

      <aside className="lg:sticky lg:top-2 lg:self-start">
        <RecentPaymentsFeed payments={terakhir} onPrintKwitansi={(p) => void cetakUlang(p)} />
      </aside>
    </div>
  );
}
