import { useCallback } from "react";
import { DrafTerkunci } from "@/components/shared/draf/DrafTerkunci";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Spinner } from "@/components/ui/spinner";
import { PemilikDraf, sebutPasien } from "@/contexts/PemilikDraf";
import { useMuat } from "@/hooks/useMuat";
import { getInvoiceState, type InvoiceStateDTO } from "@/lib/api/billing/invoice";
import type { KwitansiContext } from "@/lib/billing/kwitansiContext";
import type { OutstandingResult } from "@/lib/billing/outstandingSearch";
import type { InvoiceDetail } from "../../invoice/invoiceShared";
import { invoiceStateToDetail } from "../../invoice/invoiceStateMap";
import type { PilihanTagihan } from "../layarKasir";
import { akuiTerlanjur, kwitansiTerlanjur, type PembayaranTercatat } from "../pembayaran/catatPembayaran";
import type { ModeBayar } from "../pembayaran/isianPembayaran";
import ChargeSummaryCard from "./ChargeSummaryCard";
import QuickPaymentForm, { batasBayar, drafBayar } from "./QuickPaymentForm";

interface TagihanDimuat {
  state: InvoiceStateDTO;
  terlanjur: KwitansiContext | null;
  rincian: InvoiceDetail;
  tagihan: OutstandingResult;
}

const TIDAK_ADA_BATAS: Record<ModeBayar, { judul: string; pesan: string }> = {
  bayar: { judul: "Tagihan ini sudah lunas", pesan: "Tidak ada sisa yang perlu dibayar." },
  refund: { judul: "Tidak ada uang yang bisa dikembalikan", pesan: "Belum ada pembayaran di tagihan ini." },
};

function dariState(state: InvoiceStateDTO): TagihanDimuat {
  const rincian = invoiceStateToDetail(state);
  return {
    state,
    terlanjur: kwitansiTerlanjur(state),
    rincian,
    tagihan: {
      id: state.kunjunganId,
      noTagihan: rincian.noTagihan,
      tanggalISO: rincian.tanggalISO,
      noKunjungan: state.noKunjungan,
      pasien: rincian.pasien,
      unit: rincian.unit,
      kelas: rincian.kelas,
      penjamin: rincian.penjamin,
      dpjp: rincian.dpjp,
      total: state.grandTotal,
      dibayar: state.dibayar,
      status: rincian.status,
      sisaTagihan: state.sisa,
    },
  };
}

export function TagihanTerpilih({
  pilihan: { id, mode }, awal, shiftId, onTercatat, onGagal,
}: {
  pilihan: PilihanTagihan;
  awal: OutstandingResult | null;
  shiftId: string;
  onTercatat: (hasil: PembayaranTercatat) => void;
  onGagal: () => void;
}) {
  const ambil = useCallback(async (signal: AbortSignal) => dariState(await getInvoiceState(id, signal)), [id]);
  const { data, galat, muat, ganti } = useMuat(ambil);
  const tagihan = data?.tagihan ?? awal;

  if (!tagihan) {
    return galat ? (
      <GalatSederhana judul="Tagihan belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />
    ) : (
      <p className="flex items-center gap-2 rounded-xl bg-white p-4 text-xs text-muted-foreground ring-1 ring-slate-200">
        <Spinner aria-hidden="true" /> Memuat tagihan…
      </p>
    );
  }

  function tercatat(hasil: PembayaranTercatat) {
    ganti(dariState(hasil.state));
    onTercatat(hasil);
  }

  if (batasBayar(tagihan, mode) <= 0 && !data?.terlanjur) {
    return (
      <div className="flex flex-col gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{TIDAK_ADA_BATAS[mode].judul}</h3>
          <p className="text-xs text-muted-foreground">
            {sebutPasien({ name: tagihan.pasien.nama, noRM: tagihan.pasien.noRM })}. {TIDAK_ADA_BATAS[mode].pesan}
          </p>
        </div>
        <DrafTerkunci draf={[drafBayar(mode)]} subjek={id} alasan="Isian ini tidak bisa disimpan lagi." />
      </div>
    );
  }

  return (
    <PemilikDraf value={sebutPasien({ name: tagihan.pasien.nama, noRM: tagihan.pasien.noRM })}>
      <QuickPaymentForm
        tagihan={tagihan}
        mode={mode}
        shiftId={shiftId}
        terlanjur={data?.terlanjur ?? null}
        onAkui={() => {
          if (!data) return;
          akuiTerlanjur(id);
          tercatat({ state: data.state, kwitansi: data.terlanjur });
        }}
        onTercatat={tercatat}
        onGagal={() => {
          onGagal();
          void muat();
        }}
      >
        {galat && !data ? (
          <GalatSederhana judul="Rincian biaya belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />
        ) : (
          <ChargeSummaryCard rincian={data?.rincian ?? null} />
        )}
      </QuickPaymentForm>
    </PemilikDraf>
  );
}
