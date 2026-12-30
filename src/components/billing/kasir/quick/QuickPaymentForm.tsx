"use client";

import { useId, useState, type ReactNode } from "react";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { Button } from "@/components/ui/button";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { kamarBelumBertarif } from "@/lib/billing/hitungTagihan";
import type { KwitansiContext } from "@/lib/billing/kwitansiContext";
import type { InvoiceStateDTO } from "@/lib/api/billing/invoice";
import { cn } from "@/lib/ui/utils";
import { fmtRupiah, type PaymentKategori } from "../../invoice/invoiceShared";
import { penjaminTagihan, tempatRawat } from "../../tagihan/petaTagihan";
import type { PembayaranTercatat } from "../pembayaran/catatPembayaran";
import { fokusMedan, MedanPembayaran, type PintasanNominal } from "../pembayaran/MedanPembayaran";
import {
  BAYAR_KOSONG, DRAF_BAYAR, DRAF_REFUND, medanPertamaSalah, nominalBerlaku, periksaBayar, susunKiriman, type ModeBayar,
} from "../pembayaran/isianPembayaran";
import { KonfirmasiPembayaran } from "../pembayaran/KonfirmasiPembayaran";
import { SudahTercatat } from "../pembayaran/SudahTercatat";
import { useAlurCatat } from "../pembayaran/useAlurCatat";

interface AturanMode {
  draf: typeof DRAF_BAYAR;
  kategori: PaymentKategori;
  judul: string;
  labelBatas: string;
  sebutanBatas: string;
  labelNominal: string;
  penuh: string;
  tombol: string;
  tanya: string;
  contohCatatan: string;
}

const ATURAN: Record<ModeBayar, AturanMode> = {
  bayar: {
    draf: DRAF_BAYAR,
    kategori: "Pembayaran",
    judul: "Pembayaran untuk",
    labelBatas: "Sisa tagihan",
    sebutanBatas: "sisa tagihan",
    labelNominal: "Nominal bayar",
    penuh: "Lunasi sisa",
    tombol: "Terima pembayaran",
    tanya: "Terima pembayaran ini?",
    contohCatatan: "mis. cicilan ke-2",
  },
  refund: {
    draf: DRAF_REFUND,
    kategori: "Refund",
    judul: "Pengembalian uang untuk",
    labelBatas: "Sudah dibayar",
    sebutanBatas: "uang yang sudah dibayar",
    labelNominal: "Nominal dikembalikan",
    penuh: "Kembalikan semua",
    tombol: "Kembalikan uang",
    tanya: "Kembalikan uang ini?",
    contohCatatan: "mis. kelebihan bayar",
  },
};

const PECAHAN = [100_000, 500_000, 1_000_000];
const singkat = (n: number): string => (n >= 1_000_000 ? `${n / 1_000_000} juta` : `${n / 1_000} ribu`);

const susunPintasan = (maks: number, saran: number, penuh: string): PintasanNominal[] => [
  ...(saran < maks ? [{ label: "Kelebihan bayar", nominal: null }, { label: penuh, nominal: String(maks) }] : [{ label: penuh, nominal: null }]),
  { label: "Setengah", nominal: String(Math.floor(maks / 2)) },
  ...PECAHAN.filter((n) => n < maks).map((n) => ({ label: singkat(n), nominal: String(n) })),
];

export const batasBayar = (tagihan: InvoiceStateDTO, mode: ModeBayar): number =>
  mode === "refund" ? tagihan.dibayar : tagihan.sisa;

const saranNominal = ({ lebihBayar }: InvoiceStateDTO, mode: ModeBayar, maks: number): number =>
  mode === "refund" && lebihBayar > 0 ? lebihBayar : maks;

const nomorTagihan = ({ noInvoice, noKunjungan }: InvoiceStateDTO): string => noInvoice ?? noKunjungan;

export const drafBayar = (mode: ModeBayar) => ATURAN[mode].draf;

function sebutAkibat(mode: ModeBayar, nominal: number, maks: number, { items }: InvoiceStateDTO): string {
  if (mode === "refund") return "Uang dikembalikan ke pasien dan kwitansi pengembalian terbit.";
  if (nominal >= maks && kamarBelumBertarif(items)) {
    return "Tarif kamar pasien ini belum diisi, jadi tagihan belum difinalisasi. Sisanya muncul lagi sesudah tarifnya diisi.";
  }
  if (nominal >= maks) return "Tagihan ini lunas, lalu langsung difinalisasi. Mengubahnya lagi harus lewat Batalkan finalisasi.";
  return `Sisa sesudah pembayaran ini ${fmtRupiah(maks - nominal)}. Tagihan belum difinalisasi.`;
}

export default function QuickPaymentForm({
  tagihan, mode, shiftId, terlanjur, onAkui, onTercatat, onGagal, children,
}: {
  tagihan: InvoiceStateDTO;
  mode: ModeBayar;
  shiftId: string;
  terlanjur: KwitansiContext | null;
  onAkui: () => void;
  onTercatat: (hasil: PembayaranTercatat) => void;
  onGagal: () => void;
  children: ReactNode;
}) {
  const aturan = ATURAN[mode];
  const refund = mode === "refund";
  const maks = batasBayar(tagihan, mode);
  const saran = saranNominal(tagihan, mode, maks);
  const awalan = useId();
  const [diperiksa, setDiperiksa] = useState(false);
  const { isian, lanjutan, ubah, mulaiDari, tandaiTersimpan } = useIsianDraf(aturan.draf, tagihan.kunjunganId, BAYAR_KOSONG);
  const alur = useAlurCatat({
    kunjunganId: tagihan.kunjunganId,
    sudahDibayar: tagihan.dibayar,
    sebutan: aturan.draf.nama,
    onGagal,
    onTercatat: (hasil) => {
      bersihkan();
      onTercatat(hasil);
    },
  });

  function bersihkan() {
    setDiperiksa(false);
    tandaiTersimpan(isian, BAYAR_KOSONG);
  }

  const nominal = nominalBerlaku(isian, saran);
  const galat = periksaBayar(isian, nominal, { maks, sebutan: aturan.sebutanBatas });

  function periksaLaluTanya() {
    setDiperiksa(true);
    const salah = medanPertamaSalah(galat);
    if (salah) fokusMedan(awalan, salah);
    else alur.tanya(susunKiriman(isian, { nominal, kategori: aturan.kategori, shiftId }));
  }

  return (
    <form
      noValidate
      aria-label={`${aturan.judul} ${tagihan.pasien.nama}`}
      onSubmit={(e) => {
        e.preventDefault();
        periksaLaluTanya();
      }}
      data-accent={refund ? "rose" : "amber"}
      className="flex flex-col gap-4 rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200"
    >
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{aturan.judul}</p>
          <h3 className="text-sm font-semibold text-slate-900">{tagihan.pasien.nama}</h3>
          <p className="text-xs text-muted-foreground tabular-nums">
            No. RM {tagihan.pasien.noRM} · {nomorTagihan(tagihan)} · {tempatRawat(tagihan)} · {penjaminTagihan(tagihan.penjaminTipe).nama}
          </p>
        </div>
        <p className="text-right text-xs text-muted-foreground">
          {aturan.labelBatas}
          <span className={cn("block text-lg font-bold tabular-nums", refund ? "text-rose-700" : "text-amber-800")}>{fmtRupiah(maks)}</span>
          {refund && saran < maks && <span className="font-medium text-amber-900">lebih bayar {fmtRupiah(saran)}</span>}
        </p>
      </header>

      {lanjutan && (
        <LanjutanDraf
          pada={lanjutan.pada}
          judulBuang="Mulai dari awal?"
          isian={[aturan.draf.nama]}
          onUlang={() => {
            setDiperiksa(false);
            mulaiDari(BAYAR_KOSONG);
          }}
        />
      )}

      {children}

      {terlanjur ? (
        <SudahTercatat
          pembayaran={terlanjur.payment}
          onLihat={() => {
            bersihkan();
            onAkui();
          }}
        />
      ) : (
        <>
          <MedanPembayaran
            awalan={awalan}
            isian={isian}
            nominal={nominal}
            labelNominal={aturan.labelNominal}
            pintasan={susunPintasan(maks, saran, aturan.penuh)}
            galat={diperiksa ? galat : {}}
            contohCatatan={aturan.contohCatatan}
            onUbah={ubah}
          />
          <Button type="submit" size="sm" className="w-full">
            {aturan.tombol} {fmtRupiah(nominal)}
          </Button>
        </>
      )}

      <KonfirmasiPembayaran
        alur={alur}
        judul={aturan.tanya}
        tombol={aturan.tombol}
        bahaya={refund}
        pasien={`${tagihan.pasien.nama} (${tagihan.pasien.noRM})`}
        tagihan={nomorTagihan(tagihan)}
        akibat={(diajukan) => sebutAkibat(mode, diajukan, maks, tagihan)}
      />
    </form>
  );
}
