"use client";

import { useMemo } from "react";
import { ArrowLeft, SearchX, WalletCards } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { getInvoiceState } from "@/lib/api/billing/invoice";
import type { KasirShift } from "@/lib/billing/kasirShiftMock";
import type { KwitansiContext } from "@/lib/billing/kwitansiContext";
import { searchOutstanding, topOutstandingSuggestions } from "@/lib/billing/outstandingSearch";
import type { ShiftPaymentLog } from "@/lib/billing/shiftPaymentsMock";
import type { TagihanRow } from "@/lib/billing/tagihanBoardMock";
import { toast } from "@/lib/ui/toastStore";
import { invoiceStateToDetail } from "../../invoice/invoiceStateMap";
import { BAYAR_AWAL, type LayarBayar, type PilihanTagihan } from "../layarKasir";
import type { PembayaranTercatat } from "../pembayaran/catatPembayaran";
import { DaftarKosong } from "../pembayaran/DaftarKosong";
import { DRAF_BAYAR, DRAF_REFUND } from "../pembayaran/isianPembayaran";
import { IsianTertahan } from "../pembayaran/IsianTertahan";
import { KepalaDaftar } from "../pembayaran/KepalaDaftar";
import OutstandingResultRow from "./OutstandingResultRow";
import QuickSearchInput from "./QuickSearchInput";
import RecentPaymentsFeed from "./RecentPaymentsFeed";
import { TagihanTerpilih } from "./TagihanTerpilih";

interface Props {
  shift: KasirShift;
  baris: TagihanRow[];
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

export default function QuickBayarPanel({ shift, baris, terakhir, layar, onLayar, onTercatat, onGagal, onCetak }: Props) {
  const { cari, pilihan } = layar;
  const kata = cari.trim();
  const hasil = useMemo(() => (kata ? searchOutstanding(kata, baris) : topOutstandingSuggestions(baris)), [kata, baris]);
  const awal = useMemo(() => {
    const baru = baris.find((b) => b.id === pilihan?.id);
    return baru ? { ...baru, sisaTagihan: baru.total - baru.dibayar } : null;
  }, [baris, pilihan?.id]);

  const pilih = (tagihan: PilihanTagihan) => onLayar({ cari, pilihan: tagihan });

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
              awal={awal}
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
            <KepalaDaftar
              ikon={WalletCards}
              judul={kata ? "Hasil pencarian" : "Sisa tagihan terbesar"}
              ket={kata ? `${hasil.length} tagihan cocok dengan "${kata}"` : "Pilih tagihan untuk menerima pembayaran"}
            />
            {hasil.length === 0 ? (
              <DaftarKosong
                ikon={SearchX}
                judul="Tidak ada tagihan dengan sisa"
                ket={kata ? "Periksa lagi nama, No. RM, atau nomor kunjungannya." : "Semua tagihan di daftar ini sudah lunas."}
              />
            ) : (
              <ul className="flex flex-col gap-2">
                {hasil.map((t) => (
                  <li key={t.id}>
                    <OutstandingResultRow row={t} onSelect={() => pilih({ id: t.id, mode: "bayar" })} />
                  </li>
                ))}
              </ul>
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
