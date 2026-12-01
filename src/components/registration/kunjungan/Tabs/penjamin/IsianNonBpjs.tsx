"use client";

// Isian penjamin non-BPJS. Hanya field yang benar-benar disimpan server (ChangePenjaminInput:
// penjaminNama + noPolis) yang ditampilkan — metode bayar dipilih di Kasir saat pembayaran.

import type { RefObject } from "react";
import { ArrowRight, Banknote, FileSignature, HardHat, Receipt, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MEDAN_INPUT, Medan, SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { cn } from "@/lib/ui/utils";
import { Catatan } from "../kecelakaan/kecelakaanShared";

function Fakta({ ikon: Ikon, judul, children }: { ikon: LucideIcon; judul: string; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70 ring-inset">
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-md bg-white text-slate-600 ring-1 ring-slate-200 [&_svg]:size-3.5">
        <Ikon />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-900">{judul}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{children}</p>
      </div>
    </li>
  );
}

export function IsianUmum() {
  return (
    <ul className="grid gap-2 @2xl:grid-cols-3">
      <Fakta ikon={Receipt} judul="Tarif umum RS">Seluruh layanan kunjungan ini ditagih dengan tarif umum.</Fakta>
      <Fakta ikon={Banknote} judul="Bayar di Kasir">Metode bayar (tunai, transfer, QRIS, kartu) dipilih saat pembayaran.</Fakta>
      <Fakta ikon={FileSignature} judul="Persetujuan biaya">Pastikan pasien atau keluarga menyetujui biaya sebelum pelayanan.</Fakta>
    </ul>
  );
}

export function IsianNaker({
  id, kpj, onKpj, onBukaKecelakaan,
}: {
  id: string;
  kpj: string;
  onKpj: (v: string) => void;
  onBukaKecelakaan?: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Catatan nada="sky" ikon={HardHat}>
        Kecelakaan kerja / penyakit akibat kerja ditanggung <span className="font-semibold">BPJS Ketenagakerjaan (JKK)</span>,
        bukan JKN. Kunjungan dicatat sebagai penjamin Asuransi bernama BPJS Ketenagakerjaan.
      </Catatan>
      <Medan id={`${id}-kpj`} label="No. KPJ (kartu peserta)" hint="Opsional — disimpan sebagai nomor kepesertaan pada jaminan pasien." className="@lg:max-w-xs">
        {(desc) => (
          <Input
            id={`${id}-kpj`}
            name="noKpj"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={40}
            value={kpj}
            onChange={(e) => onKpj(e.target.value)}
            aria-describedby={desc}
            className={cn(MEDAN_INPUT, "tracking-wide tabular-nums")}
          />
        )}
      </Medan>
      <Catatan
        nada="slate"
        judul="Lengkapi laporan kecelakaan kerja"
        aksi={
          onBukaKecelakaan && (
            <Button type="button" variant="outline" size="xs" onClick={onBukaKecelakaan} className={cn(SENTUH, "shrink-0 bg-white")}>
              Data Kecelakaan
              <ArrowRight aria-hidden="true" />
            </Button>
          )
        }
      >
        NPP perusahaan, laporan Tahap I (2×24 jam), dan penetapan penjaminan e-PLKK dicatat di tab Data Kecelakaan.
      </Catatan>
    </div>
  );
}

export function IsianAsuransi({
  id, nama, onNama, polis, onPolis, galat, namaRef,
}: {
  id: string;
  nama: string;
  onNama: (v: string) => void;
  polis: string;
  onPolis: (v: string) => void;
  /** Pesan galat nama asuransi (muncul sesudah mencoba simpan). */
  galat?: string;
  namaRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 @2xl:grid-cols-2">
        <Medan id={`${id}-nama`} label="Nama asuransi" wajib hint="Mis. Prudential, AXA Mandiri, Allianz." galat={galat}>
          {(desc, salah) => (
            <Input
              ref={namaRef}
              id={`${id}-nama`}
              name="penjaminNama"
              type="text"
              autoComplete="off"
              maxLength={120}
              required
              value={nama}
              onChange={(e) => onNama(e.target.value)}
              aria-invalid={salah}
              aria-describedby={desc}
              className={MEDAN_INPUT}
            />
          )}
        </Medan>
        <Medan id={`${id}-polis`} label="No. polis" hint="Opsional.">
          {(desc) => (
            <Input
              id={`${id}-polis`}
              name="noPolis"
              type="text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={40}
              value={polis}
              onChange={(e) => onPolis(e.target.value)}
              aria-describedby={desc}
              className={cn(MEDAN_INPUT, "tracking-wide tabular-nums")}
            />
          )}
        </Medan>
      </div>
      <Catatan nada="sky">Nama dan No. polis disimpan sebagai jaminan utama pasien untuk kunjungan berikutnya.</Catatan>
    </div>
  );
}
