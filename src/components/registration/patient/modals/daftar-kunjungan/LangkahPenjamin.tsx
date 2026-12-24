"use client";

// Langkah 2 "Penjamin" — komponen yang SAMA dengan tab Ubah Penjamin: jenis (4 kartu radio) lalu
// isian per jenis. BPJS: cek kepesertaan → kartu peserta → sakelar "Terbitkan SEP sekarang"
// (mati = SEP ditangguhkan, langkah Data SEP dilewati). Hasil cek dipegang induk → tetap ada saat
// operator berganti jenis lalu kembali.

import type { RefObject } from "react";
import { Clock, HardHat, HeartPulse, ShieldCheck, ShieldHalf, Wallet } from "lucide-react";
import type { PatientMaster } from "@/lib/data";
import { Bagian, Catatan } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { PilihJenisPenjamin } from "@/components/registration/kunjungan/Tabs/penjamin/PilihJenisPenjamin";
import { CekKepesertaan } from "@/components/registration/kunjungan/Tabs/penjamin/CekKepesertaan";
import { IsianAsuransi, IsianNaker, IsianUmum } from "@/components/registration/kunjungan/Tabs/penjamin/IsianNonBpjs";
import type { PenjaminType } from "@/components/registration/kunjungan/Tabs/penjamin/penjaminConfig";
import { BarisSakelar } from "@/components/registration/kunjungan/Tabs/updateSep/SepIsian";
import type { BpjsData } from "@/components/registration/kunjungan/Tabs/sep/sepTypes";
import type { PenjaminForm, UnitDaftar } from "./config";
import type { GalatPenjamin } from "./validasiDaftar";

export function LangkahPenjamin({
  b, patient, unit, penjamin, jenisAwal, onJenis, ubah, peserta, onPeserta, prefilledNoKartu,
  kartuRef, namaRef, galat, pesanPeserta, onPesanPesertaClear, terbitSep, onTerbitSep, booking,
}: {
  b: string;
  patient: PatientMaster;
  unit: UnitDaftar;
  penjamin: PenjaminForm;
  /** Jenis penjamin di rekam medis (lencana "Saat ini"). */
  jenisAwal: PenjaminType;
  onJenis: (j: PenjaminType) => void;
  ubah: (patch: Partial<PenjaminForm>) => void;
  peserta: BpjsData | null;
  onPeserta: (r: BpjsData | null) => void;
  prefilledNoKartu?: string;
  kartuRef: RefObject<HTMLInputElement | null>;
  namaRef: RefObject<HTMLInputElement | null>;
  galat: GalatPenjamin;
  pesanPeserta: string | null;
  onPesanPesertaClear: () => void;
  terbitSep: boolean;
  onTerbitSep: (v: boolean) => void;
  booking: boolean;
}) {
  const noTersimpan = patient.penjamin.nomor ?? "";

  return (
    <div className="flex flex-col gap-3">
      <Bagian id={`${b}-h-jenis`} ikon={ShieldHalf} judul="Jenis penjamin" ket="Lencana “Saat ini” = jaminan di rekam medis pasien.">
        <PilihJenisPenjamin idLabel={`${b}-h-jenis`} value={penjamin.jenis} current={jenisAwal} onChange={onJenis} />
      </Bagian>

      {penjamin.jenis === "bpjs-jkn" && (
        <Bagian id={`${b}-h-peserta`} ikon={HeartPulse} judul="Cek kepesertaan JKN" nada="emerald">
          <CekKepesertaan
            // Remount saat No. kartu penuh dari DB tiba → isian terisi nomor utuh, bukan termasker.
            key={prefilledNoKartu ? "penuh" : "awal"}
            defaultNoKartu={prefilledNoKartu || noTersimpan}
            patientName={patient.name}
            savedNoKartu={prefilledNoKartu || noTersimpan}
            result={peserta}
            onResult={onPeserta}
            inputRef={kartuRef}
            pesanLuar={pesanPeserta ?? galat.peserta ?? null}
            onPesanLuarClear={onPesanPesertaClear}
          />
          {peserta && booking && (
            <Catatan nada="slate" ikon={Clock} judul="SEP diterbitkan pada hari kunjungan">
              Rujukan dicatat sekarang. Saat check-in, pasien diarahkan ke loket admisi untuk penerbitan SEP.
            </Catatan>
          )}
          {peserta && !booking && (
            <div className="flex flex-col gap-2 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70 ring-inset">
              <BarisSakelar
                id={`${b}-terbitSep`}
                label="Terbitkan SEP sekarang"
                ket={
                  terbitSep
                    ? "SEP terbit bersamaan dengan pendaftaran — isi data SEP di langkah berikutnya."
                    : "SEP ditangguhkan — terbitkan nanti dari tab Ubah Penjamin di detail kunjungan."
                }
                checked={terbitSep}
                onChange={onTerbitSep}
              />
              {!terbitSep && unit === "Rawat Jalan" && (
                <p className="text-[11px] text-muted-foreground">Rujukan tetap dicatat sekarang — wajib untuk BPJS rawat jalan.</p>
              )}
            </div>
          )}
        </Bagian>
      )}

      {penjamin.jenis === "umum" && (
        <Bagian id={`${b}-h-umum`} ikon={Wallet} judul="Umum / mandiri">
          <IsianUmum />
        </Bagian>
      )}

      {penjamin.jenis === "bpjs-naker" && (
        <Bagian id={`${b}-h-naker`} ikon={HardHat} judul="BPJS Ketenagakerjaan" nada="sky">
          <IsianNaker id={`${b}-naker`} kpj={penjamin.kpj} onKpj={(v) => ubah({ kpj: v })} />
        </Bagian>
      )}

      {penjamin.jenis === "asuransi" && (
        <Bagian id={`${b}-h-asuransi`} ikon={ShieldCheck} judul="Asuransi lain" nada="sky">
          <IsianAsuransi
            id={`${b}-asuransi`}
            nama={penjamin.nama}
            onNama={(v) => ubah({ nama: v })}
            polis={penjamin.noPolis}
            onPolis={(v) => ubah({ noPolis: v })}
            galat={galat.asuransi}
            namaRef={namaRef}
          />
          {penjamin.tipe === "Jamkesda" && (
            <Catatan nada="slate">Jaminan rekam medis pasien = Jamkesda — tercatat sebagai Jamkesda.</Catatan>
          )}
        </Bagian>
      )}
    </div>
  );
}
