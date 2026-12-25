import { useCallback } from "react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { DrafTerkunci } from "@/components/shared/draf/DrafTerkunci";
import { PemilikDraf, sebutPasien } from "@/contexts/PemilikDraf";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { getInvoiceState, type InvoiceStateDTO } from "@/lib/api/billing/invoice";
import type { KwitansiContext } from "@/lib/billing/kwitansiContext";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { InvoiceDetail } from "../../invoice/invoiceShared";
import { invoiceStateToDetail } from "../../invoice/invoiceStateMap";
import type { PilihanTagihan } from "../layarKasir";
import { akuiTerlanjur, kwitansiTerlanjur, type PembayaranTercatat } from "../pembayaran/catatPembayaran";
import type { ModeBayar } from "../pembayaran/isianPembayaran";
import { MenungguPilihan } from "../pembayaran/MenungguPilihan";
import ChargeSummaryCard from "./ChargeSummaryCard";
import QuickPaymentForm, { batasBayar, drafBayar } from "./QuickPaymentForm";

interface TagihanDimuat {
  state: InvoiceStateDTO;
  terlanjur: KwitansiContext | null;
  rincian: InvoiceDetail;
}

const ingatanTerpilih = makeIngatan<TagihanDimuat>({ maks: 1 });

const TIDAK_ADA_BATAS: Record<ModeBayar, { judul: string; pesan: string }> = {
  bayar: { judul: "Tagihan ini sudah lunas", pesan: "Tidak ada sisa yang perlu dibayar." },
  refund: { judul: "Tidak ada uang yang bisa dikembalikan", pesan: "Belum ada pembayaran di tagihan ini." },
};

const dariState = (state: InvoiceStateDTO): TagihanDimuat => ({
  state,
  terlanjur: kwitansiTerlanjur(state),
  rincian: invoiceStateToDetail(state),
});

export function TagihanTerpilih({
  pilihan: { id, mode }, shiftId, onTercatat, onGagal,
}: {
  pilihan: PilihanTagihan;
  shiftId: string;
  onTercatat: (hasil: PembayaranTercatat) => void;
  onGagal: () => void;
}) {
  const ambil = useCallback(async (signal: AbortSignal) => dariState(await getInvoiceState(id, signal)), [id]);
  const { data, galat, muat, ganti } = useMuatIngat(ingatanTerpilih, id, ambil);

  if (!data) return <MenungguPilihan sebutan="Tagihan" galat={galat} onUlang={() => void muat()} />;

  const { state, terlanjur, rincian } = data;
  const pasien = sebutPasien({ name: state.pasien.nama, noRM: state.pasien.noRM });

  function tercatat(hasil: PembayaranTercatat) {
    ganti(dariState(hasil.state));
    onTercatat(hasil);
  }

  if (batasBayar(state, mode) <= 0 && !terlanjur) {
    return (
      <div className="flex flex-col gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{TIDAK_ADA_BATAS[mode].judul}</h3>
          <p className="text-xs text-muted-foreground">
            {pasien}. {TIDAK_ADA_BATAS[mode].pesan}
          </p>
        </div>
        <DrafTerkunci draf={[drafBayar(mode)]} subjek={id} alasan="Isian ini tidak bisa disimpan lagi." />
      </div>
    );
  }

  return (
    <PemilikDraf value={pasien}>
      <GalatMuatan sebutan="Tagihan" adaData galat={galat} onUlang={() => void muat()} />
      <QuickPaymentForm
        tagihan={state}
        mode={mode}
        shiftId={shiftId}
        terlanjur={terlanjur}
        onAkui={() => {
          akuiTerlanjur(id);
          tercatat({ state, kwitansi: terlanjur });
        }}
        onTercatat={tercatat}
        onGagal={() => {
          onGagal();
          void muat();
        }}
      >
        <ChargeSummaryCard rincian={rincian} />
      </QuickPaymentForm>
    </PemilikDraf>
  );
}
