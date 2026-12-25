import { getRingkasanTagihan } from "@/lib/api/billing/cariTagihan";
import { getPaymentSummary, listRecentPayments, type PaymentSummaryDTO, type RecentPaymentDTO } from "@/lib/api/billing/invoice";
import { getShiftBoard, type ShiftBoardDTO, type ShiftDTO } from "@/lib/api/billing/shift";
import type { CounterId, KasirShift } from "@/lib/billing/kasirShiftMock";
import type { ShiftPaymentLog } from "@/lib/billing/shiftPaymentsMock";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { localYmd } from "@/lib/time/localTime";
import type { MetodeBayar, PaymentKategori, PaymentSource } from "../invoice/invoiceShared";

export interface PapanShift {
  aktif: KasirShift | null;
  terbuka: KasirShift[];
  tertutup: KasirShift[];
}

export interface DataKasir extends PapanShift {
  hariIni: PaymentSummaryDTO | null;
  menungguDeposit: number;
  terakhir: ShiftPaymentLog[];
  gagal: string[];
}

export const INGATAN_KASIR = makeIngatan<DataKasir>({ maks: 1 });

const keShift = (d: ShiftDTO): KasirShift => ({
  id: d.id,
  counter: d.counter as CounterId,
  kasirNama: d.kasirNama,
  status: d.status,
  bukaAt: d.bukaAt,
  bukaSaldoAwal: d.bukaSaldoAwal,
  bukaCatatan: d.bukaCatatan ?? undefined,
  totalByMetode: d.totalByMetode,
  totalTransaksi: d.totalTransaksi,
  totalRefund: d.totalRefund,
  totalRefundTunai: d.totalRefundTunai,
  tutupAt: d.tutupAt ?? undefined,
  tutupSaldoAkhir: d.tutupSaldoAkhir ?? undefined,
  selisih: d.selisih ?? undefined,
  tutupCatatan: d.tutupCatatan ?? undefined,
  supervisor: d.supervisor ?? undefined,
  setoran: d.setoran ?? undefined,
});

const kePembayaran = (d: RecentPaymentDTO): ShiftPaymentLog => ({
  id: d.id,
  tanggalISO: d.tanggalISO,
  metode: d.metode as MetodeBayar,
  nominal: d.nominal,
  kasir: d.kasir,
  noKwitansi: d.noKwitansi,
  kategori: d.kategori as PaymentKategori,
  source: (d.source as PaymentSource | null) ?? undefined,
  bank: d.bank ?? undefined,
  noRef: d.noRef ?? undefined,
  catatan: d.catatan ?? undefined,
  voided: d.voided,
  invoiceId: d.kunjunganId,
  invoiceNo: d.noInvoice,
  pasienNama: d.pasienNama,
  pasienRM: d.pasienRM,
});

export const susunPapan = (papan: ShiftBoardDTO): PapanShift => ({
  aktif: papan.active && keShift(papan.active),
  terbuka: papan.open.map(keShift),
  tertutup: papan.recentClosed.map(keShift),
});

async function pembayaranShift({ aktif }: PapanShift, signal: AbortSignal): Promise<ShiftPaymentLog[]> {
  if (!aktif) return [];
  return (await listRecentPayments({ shiftId: aktif.id, limit: 10 }, signal)).map(kePembayaran);
}

const nilaiAtau = <T>(hasil: PromiseSettledResult<T>, cadangan: T): T =>
  hasil.status === "fulfilled" ? hasil.value : cadangan;

export async function muatKasir(signal: AbortSignal, lama: DataKasir | null): Promise<DataKasir> {
  const papanDimuat = getShiftBoard(signal).then(susunPapan);
  const [papan, terakhir, hariIni, menunggu] = await Promise.allSettled([
    papanDimuat,
    papanDimuat.then((p) => pembayaranShift(p, signal)),
    getPaymentSummary({ date: localYmd(new Date()) }, signal),
    getRingkasanTagihan({ status: "menunggu-deposit" }, signal),
  ]);
  if (papan.status === "rejected") throw papan.reason;

  const bagian = { "pembayaran terakhir": terakhir, "ringkasan hari ini": hariIni, "jumlah pasien yang menunggu deposit": menunggu };
  return {
    ...papan.value,
    terakhir: nilaiAtau(terakhir, lama?.aktif?.id === papan.value.aktif?.id ? lama?.terakhir ?? [] : []),
    hariIni: nilaiAtau(hariIni, lama?.hariIni ?? null),
    menungguDeposit: menunggu.status === "fulfilled" ? menunggu.value.semua.jumlah : lama?.menungguDeposit ?? 0,
    gagal: Object.entries(bagian).filter(([, hasil]) => hasil.status === "rejected").map(([nama]) => nama),
  };
}
