"use client";

import { useId, useState } from "react";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { suggestDeposit, type PasienAdmisi } from "@/lib/billing/depositMock";
import { fmtRupiah } from "../../invoice/invoiceShared";
import type { PembayaranTercatat } from "../pembayaran/catatPembayaran";
import { fokusMedan, MedanPembayaran } from "../pembayaran/MedanPembayaran";
import {
  depositKosong, DRAF_DEPOSIT, medanPertamaSalah, nominalBerlaku, periksaBayar, susunKiriman,
} from "../pembayaran/isianPembayaran";
import { KonfirmasiPembayaran } from "../pembayaran/KonfirmasiPembayaran";
import { useAlurCatat } from "../pembayaran/useAlurCatat";
import DraftInvoicePreview from "./DraftInvoicePreview";
import EstimateChargeCard from "./EstimateChargeCard";

const LOS_BAWAAN = 5;
const LOS_MAKS = 30;

export default function DepositForm({
  pasien, shiftId, onTercatat, onGagal,
}: {
  pasien: PasienAdmisi;
  shiftId: string;
  onTercatat: (hasil: PembayaranTercatat) => void;
  onGagal: () => void;
}) {
  const awalan = useId();
  const [diperiksa, setDiperiksa] = useState(false);
  const kosong = depositKosong(pasien.estimasiLOS ?? LOS_BAWAAN);
  const { isian, lanjutan, ubah, mulaiDari, tandaiTersimpan } = useIsianDraf(DRAF_DEPOSIT, pasien.id, kosong);
  const alur = useAlurCatat({
    kunjunganId: pasien.id,
    sudahDibayar: 0,
    sebutan: DRAF_DEPOSIT.nama,
    onGagal,
    onTercatat: (hasil) => {
      tandaiTersimpan(isian, kosong);
      onTercatat(hasil);
    },
  });

  const saran = suggestDeposit({
    kelas: pasien.kelas,
    losDays: isian.los,
    kategori: pasien.kategori,
    penjaminTipe: pasien.penjamin.tipe,
  });
  const nominal = nominalBerlaku(isian, saran.total);
  const galat = periksaBayar(isian, nominal);

  function periksaLaluTanya() {
    setDiperiksa(true);
    const salah = medanPertamaSalah(galat);
    if (salah) fokusMedan(awalan, salah);
    else alur.tanya(susunKiriman(isian, { nominal, kategori: "Deposit", shiftId }));
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <form
        noValidate
        aria-label={`Deposit awal ${pasien.pasien.nama}`}
        onSubmit={(e) => {
          e.preventDefault();
          periksaLaluTanya();
        }}
        data-accent="amber"
        className="flex min-w-0 flex-col gap-4 rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200"
      >
        <header>
          <p className="text-xs text-muted-foreground">Deposit awal untuk</p>
          <h3 className="text-sm font-semibold text-slate-900">{pasien.pasien.nama}</h3>
          <p className="text-xs text-muted-foreground tabular-nums">
            No. RM {pasien.pasien.noRM} · {pasien.noKunjungan} · {pasien.kelas} · {pasien.penjamin.nama}
          </p>
        </header>

        {lanjutan && (
          <LanjutanDraf
            pada={lanjutan.pada}
            judulBuang="Mulai dari awal?"
            isian={[DRAF_DEPOSIT.nama]}
            onUlang={() => {
              setDiperiksa(false);
              mulaiDari(kosong);
            }}
          />
        )}

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <Label htmlFor={`${awalan}-los`} className="text-xs">Perkiraan lama rawat</Label>
            <output htmlFor={`${awalan}-los`} className="text-xs font-semibold tabular-nums">{isian.los} hari</output>
          </div>
          <input
            id={`${awalan}-los`}
            type="range"
            min={1}
            max={LOS_MAKS}
            value={isian.los}
            onChange={(e) => ubah({ los: Number(e.target.value) })}
            className="w-full accent-amber-700"
          />
        </div>

        <EstimateChargeCard
          kelas={pasien.kelas}
          losDays={isian.los}
          penjaminTipe={pasien.penjamin.tipe}
          admisiKategori={pasien.kategori}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sky-50 px-3 py-2.5 text-xs text-sky-950">
          <p>
            Saran deposit <span className="font-bold tabular-nums">{fmtRupiah(saran.total)}</span>
            <span className="block text-sky-900 tabular-nums">
              {saran.rateInfo} = {fmtRupiah(saran.base)}, ditambah cadangan {fmtRupiah(saran.buffer)}
            </span>
          </p>
          {isian.nominal !== null && (
            <Button type="button" variant="outline" size="xs" onClick={() => ubah({ nominal: null })} className="bg-white">
              Pakai saran
            </Button>
          )}
        </div>

        <MedanPembayaran
          awalan={awalan}
          isian={isian}
          nominal={nominal}
          labelNominal="Nominal deposit"
          galat={diperiksa ? galat : {}}
          contohCatatan="mis. dititipkan oleh keluarga"
          onUbah={ubah}
        />

        <Button type="submit" size="sm" className="w-full">Terima deposit {fmtRupiah(nominal)}</Button>

        <KonfirmasiPembayaran
          alur={alur}
          judul="Terima deposit ini?"
          tombol="Terima deposit"
          pasien={`${pasien.pasien.nama} (${pasien.pasien.noRM})`}
          tagihan={pasien.noKunjungan}
          akibat={() => "Deposit mengurangi sisa tagihan pasien ini. Kwitansinya terbit sesudah tercatat."}
        />
      </form>

      <aside className="lg:sticky lg:top-2 lg:self-start">
        <DraftInvoicePreview pasien={pasien} nominal={nominal} metode={isian.metode} />
      </aside>
    </div>
  );
}
