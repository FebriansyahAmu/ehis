"use client";

import { useMemo } from "react";
import { ArrowLeft, Inbox, PiggyBank } from "lucide-react";
import { DrafTerkunci } from "@/components/shared/draf/DrafTerkunci";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { PemilikDraf, sebutPasien } from "@/contexts/PemilikDraf";
import { searchPasienAdmisi, type PasienAdmisi } from "@/lib/billing/depositMock";
import { DEPOSIT_AWAL, type LayarDeposit } from "../layarKasir";
import type { PembayaranTercatat } from "../pembayaran/catatPembayaran";
import { DaftarKosong } from "../pembayaran/DaftarKosong";
import { DRAF_DEPOSIT } from "../pembayaran/isianPembayaran";
import { IsianTertahan } from "../pembayaran/IsianTertahan";
import { KepalaDaftar } from "../pembayaran/KepalaDaftar";
import QuickSearchInput from "../quick/QuickSearchInput";
import AdmisiResultRow from "./AdmisiResultRow";
import DepositForm from "./DepositForm";

interface Props {
  shiftId: string;
  menunggu: PasienAdmisi[];
  layar: LayarDeposit;
  onLayar: (layar: LayarDeposit) => void;
  onTercatat: (hasil: PembayaranTercatat) => void;
  onGagal: () => void;
}

export default function DepositAwalPanel({ shiftId, menunggu, layar: { cari, pilihan }, onLayar, onTercatat, onGagal }: Props) {
  const kata = cari.trim();
  const hasil = useMemo(() => searchPasienAdmisi(kata, menunggu), [kata, menunggu]);
  const terpilih = menunggu.find((p) => p.id === pilihan);

  function selesai(tercatat: PembayaranTercatat) {
    onLayar(DEPOSIT_AWAL);
    onTercatat(tercatat);
  }

  if (pilihan) {
    return (
      <div className="flex flex-col gap-3">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => onLayar({ cari, pilihan: null })}
          className={`${SENTUH} self-start`}
        >
          <ArrowLeft aria-hidden="true" /> Kembali ke daftar pasien
        </Button>
        {terpilih ? (
          <PemilikDraf value={sebutPasien({ name: terpilih.pasien.nama, noRM: terpilih.pasien.noRM })}>
            <DepositForm key={terpilih.id} pasien={terpilih} shiftId={shiftId} onTercatat={selesai} onGagal={onGagal} />
          </PemilikDraf>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Pasien ini tidak menunggu deposit lagi</h3>
              <p className="text-xs text-muted-foreground">Sudah ada pembayaran di tagihannya, atau pasiennya sudah pulang.</p>
            </div>
            <DrafTerkunci draf={[DRAF_DEPOSIT]} subjek={pilihan} alasan="Isian ini tidak bisa disimpan lagi." />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-3">
        <QuickSearchInput
          value={cari}
          onChange={(teks) => onLayar({ cari: teks, pilihan: null })}
          placeholder="Cari nama, No. RM, atau nomor kunjungan…"
        />
        <IsianTertahan jenis={[DRAF_DEPOSIT]} onLanjut={({ subjek }) => onLayar({ cari, pilihan: subjek })} />
        <KepalaDaftar
          ikon={PiggyBank}
          judul={kata ? "Hasil pencarian" : "Menunggu deposit"}
          ket={kata ? `${hasil.length} pasien cocok dengan "${kata}"` : `${hasil.length} pasien rawat inap belum ada pembayaran`}
        />
        {hasil.length === 0 ? (
          <DaftarKosong
            ikon={Inbox}
            judul="Tidak ada pasien yang menunggu deposit"
            ket={kata ? "Periksa lagi nama, No. RM, atau nomor kunjungannya." : "Pasien muncul di sini sesudah terdaftar rawat inap dan belum membayar."}
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {hasil.map((p) => (
              <li key={p.id}>
                <AdmisiResultRow pasien={p} onSelect={() => onLayar({ cari, pilihan: p.id })} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <aside className="rounded-xl bg-amber-50 px-4 py-3 text-xs/relaxed text-amber-950 lg:self-start">
        <h3 className="font-semibold">Deposit awal</h3>
        <p className="mt-1">
          Uang muka sebelum pelayanan rawat inap dimulai. Nominalnya disarankan dari kelas dan perkiraan lama rawat, dan bisa
          diubah. Deposit tercatat sebagai pembayaran pertama di tagihan pasien.
        </p>
      </aside>
    </div>
  );
}
