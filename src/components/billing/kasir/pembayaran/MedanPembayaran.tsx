import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { terbilang } from "@/lib/billing/terbilang";
import { cn } from "@/lib/ui/utils";
import { METODE_CFG, METODE_ORDER } from "../../invoice/invoiceShared";
import {
  DAFTAR_BANK, hanyaAngka, perluBank, perluNoRef, pilihMetode, type GalatBayar, type IsianBayar, type MedanBayar,
} from "./isianPembayaran";
import { PilihanTombol } from "./PilihanTombol";

const OPSI_METODE = METODE_ORDER.map((m) => ({ nilai: m, label: METODE_CFG[m].label, ikon: METODE_CFG[m].icon }));
const OPSI_BANK = DAFTAR_BANK.map((nama) => ({ nilai: nama, label: nama }));
const CONTOH_REF: Partial<Record<IsianBayar["metode"], string>> = {
  Transfer: "Nomor bukti transfer",
  EDC: "Nomor persetujuan di struk EDC",
  QRIS: "Nomor transaksi QRIS",
};

export interface PintasanNominal {
  label: string;
  nominal: IsianBayar["nominal"];
}

export const idMedan = (awalan: string, medan: MedanBayar): string => `${awalan}-${medan}`;

export function fokusMedan(awalan: string, medan: MedanBayar): void {
  document.getElementById(idMedan(awalan, medan))?.focus();
}

export function MedanPembayaran({
  awalan, isian, nominal, labelNominal, ketNominal, pintasan = [], galat, contohCatatan, onUbah,
}: {
  awalan: string;
  isian: IsianBayar;
  nominal: number;
  labelNominal: string;
  ketNominal?: string;
  pintasan?: readonly PintasanNominal[];
  galat: GalatBayar;
  contohCatatan: string;
  onUbah: (perubahan: Partial<IsianBayar>) => void;
}) {
  return (
    <>
      <PilihanTombol
        id={`${awalan}-metode`}
        judul="Metode"
        nilai={isian.metode}
        opsi={OPSI_METODE}
        onPilih={(metode) => onUbah(pilihMetode(metode))}
      />

      <div className="flex flex-col gap-2">
        <Medan
          id={idMedan(awalan, "nominal")}
          label={labelNominal}
          galat={galat.nominal}
          ket={ketNominal ?? (nominal > 0 ? terbilang(nominal) : undefined)}
        >
          {(atribut) => (
            <Input
              {...atribut}
              inputMode="numeric"
              autoComplete="off"
              value={isian.nominal ?? String(nominal)}
              onChange={(e) => onUbah({ nominal: hanyaAngka(e.target.value) })}
              className="h-11 text-right text-lg font-bold tabular-nums md:text-lg"
            />
          )}
        </Medan>
        {pintasan.length > 0 && (
          <div role="group" aria-label="Isi nominal cepat" className="flex flex-wrap gap-1.5 pointer-coarse:gap-y-5">
            {pintasan.map((p) => (
              <Button
                key={p.label}
                type="button"
                variant="outline"
                size="xs"
                onClick={() => onUbah({ nominal: p.nominal })}
                className={cn(SENTUH, "bg-white")}
              >
                {p.label}
              </Button>
            ))}
          </div>
        )}
      </div>

      {perluBank(isian.metode) && (
        <PilihanTombol
          id={idMedan(awalan, "bank")}
          judul="Bank"
          nilai={isian.bank}
          opsi={OPSI_BANK}
          galat={galat.bank}
          onPilih={(bank) => onUbah({ bank })}
        />
      )}

      {perluNoRef(isian.metode) && (
        <Medan id={idMedan(awalan, "noRef")} label="Nomor referensi" galat={galat.noRef} ket={CONTOH_REF[isian.metode]}>
          {(atribut) => (
            <Input
              {...atribut}
              autoComplete="off"
              spellCheck={false}
              maxLength={80}
              value={isian.noRef}
              onChange={(e) => onUbah({ noRef: e.target.value })}
              className="tabular-nums"
            />
          )}
        </Medan>
      )}

      <Medan id={`${awalan}-catatan`} label="Catatan (opsional)">
        {(atribut) => (
          <Input
            {...atribut}
            autoComplete="off"
            maxLength={500}
            value={isian.catatan}
            onChange={(e) => onUbah({ catatan: e.target.value })}
            placeholder={contohCatatan}
          />
        )}
      </Medan>
    </>
  );
}
