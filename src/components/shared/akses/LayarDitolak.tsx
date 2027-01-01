"use client";

import { useState } from "react";
import { LockKeyhole, ShieldAlert } from "lucide-react";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { TombolKembali, type AsalLayar } from "@/components/shared/rekam-medis/LayarMuatan";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { JAM_DARURAT } from "@/lib/akses/hakAkses";
import type { AksesDitolak } from "@/lib/akses/penolakan";
import { HALAMAN_AREA } from "@/lib/kunjungan/alamatRekam";
import { cn } from "@/lib/ui/utils";
import { DialogDarurat } from "./DialogDarurat";

interface Props {
  ditolak: AksesDitolak;
  asal: AsalLayar;
  onDibuka: () => void;
}

export function LayarDitolak({ ditolak: { kunjunganId, area, bisaDarurat }, asal, onDibuka }: Props) {
  const [buka, setBuka] = useState(false);
  const { label } = HALAMAN_AREA[area];
  return (
    <Empty className="flex-1">
      <EmptyHeader>
        <EmptyMedia variant="icon"><LockKeyhole aria-hidden="true" /></EmptyMedia>
        <EmptyTitle className="text-sm">{bisaDarurat ? `Pasien ini dirawat di ${label}` : `Pasien ini terakhir dirawat di ${label}`}</EmptyTitle>
        <EmptyDescription className="text-xs">
          {bisaDarurat
            ? `Rekam medisnya di luar bagian Anda. Kalau pasien ini perlu Anda tangani sekarang, buka akses darurat. Aksesnya berlaku ${JAM_DARURAT} jam dan tercatat.`
            : "Rekam medisnya di luar bagian Anda. Kalau Anda bertugas di sana, minta administrator memperbarui unit kerja Anda."}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row justify-center gap-2">
        <TombolKembali {...asal} />
        {bisaDarurat && (
          <Button type="button" size="xs" onClick={() => setBuka(true)} className={cn(SENTUH, TOMBOL_UTAMA)}>
            <ShieldAlert aria-hidden="true" /> Akses darurat
          </Button>
        )}
      </EmptyContent>
      {buka && <DialogDarurat kunjunganId={kunjunganId} onTutup={() => setBuka(false)} onDibuka={onDibuka} />}
    </Empty>
  );
}
