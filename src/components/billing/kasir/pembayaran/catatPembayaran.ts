import { recordPayment, type InvoiceStateDTO, type PaymentInput } from "@/lib/api/billing/invoice";
import type { KwitansiContext } from "@/lib/billing/kwitansiContext";
import { kirimSekali, lupakanPermintaan, permintaanTertunda } from "@/lib/draf/kirimSekali";
import { invoiceStateToDetail } from "../../invoice/invoiceStateMap";

export interface PengajuanBayar {
  kiriman: PaymentInput;
  sudahDibayar: number;
}

export interface PembayaranTercatat {
  state: InvoiceStateDTO;
  kwitansi: KwitansiContext | null;
}

const kunciBayar = (kunjunganId: string): string => `pembayaran:${kunjunganId}`;

function kwitansiUntuk(state: InvoiceStateDTO, idPembayaran: string): KwitansiContext | null {
  const detail = invoiceStateToDetail(state);
  const payment = detail.payments.find((p) => p.id === idPembayaran);
  return payment ? { detail, payment } : null;
}

export const catatPembayaran = (kunjunganId: string, pengajuan: PengajuanBayar): Promise<PembayaranTercatat> =>
  kirimSekali(kunciBayar(kunjunganId), pengajuan, async ({ kiriman }, idPermintaan) => {
    const state = await recordPayment(kunjunganId, kiriman, idPermintaan);
    return { state, kwitansi: kwitansiUntuk(state, idPermintaan) };
  });

export function kwitansiTerlanjur(state: InvoiceStateDTO): KwitansiContext | null {
  const id = permintaanTertunda(kunciBayar(state.kunjunganId))?.id ?? null;
  return id === null ? null : kwitansiUntuk(state, id);
}

export const akuiTerlanjur = (kunjunganId: string): void => lupakanPermintaan(kunciBayar(kunjunganId));
