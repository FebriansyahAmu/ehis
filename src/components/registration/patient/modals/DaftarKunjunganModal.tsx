"use client";

import { useState } from "react";
import { MotionConfig } from "framer-motion";
import { KonfirmasiBuang } from "@/components/shared/draf/KonfirmasiBuang";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useSessionOptional } from "@/contexts/SessionContext";
import type { KunjunganDTO } from "@/lib/api/kunjungan";
import type { PatientMaster } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import type { BatasDaftar } from "../batasDaftar";
import { BadanDaftar } from "./daftar-kunjungan/BadanDaftar";
import type { KunjunganForm, SpriDpjpHint } from "./daftar-kunjungan/config";
import { DRAF_DAFTAR, JUDUL_BUANG_DAFTAR } from "./daftar-kunjungan/isianDaftar";
import { KakiDaftar } from "./daftar-kunjungan/KakiDaftar";
import { KepalaDaftar } from "./daftar-kunjungan/KepalaDaftar";
import { SepPrintModal } from "./daftar-kunjungan/SepCetak";
import { useDaftarKunjungan } from "./daftar-kunjungan/useDaftarKunjungan";

const TANPA_BATAS: BatasDaftar = { mulaiBesok: false };

export function DaftarKunjunganModal({
  subjek, patient, onClose, kodebooking, onRegistered, initial, spriDpjp, batas = TANPA_BATAS, onLengkapi,
}: {
  subjek: string;
  patient: PatientMaster;
  onClose: () => void;
  kodebooking?: string;
  onRegistered?: (kunjungan: KunjunganDTO) => void;
  initial?: Partial<KunjunganForm>;
  spriDpjp?: SpriDpjpHint;
  batas?: BatasDaftar;
  onLengkapi?: () => void;
}) {
  const petugas = useSessionOptional()?.session?.namaTampil ?? "Operator Loket";
  const p = useDaftarKunjungan({
    subjek, patient, petugas, batas, kodebooking, initial, spri: spriDpjp, onClose, onRegistered,
  });
  const [cetak, setCetak] = useState(false);

  return (
    <>
      <Dialog open={!cetak} onOpenChange={(buka) => !buka && p.tutup()}>
        <DialogContent
          data-accent="emerald"
          showCloseButton={!p.mengirim}
          onEscapeKeyDown={(e) => p.mengirim && e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          className={cn(
            "flex max-h-[calc(100dvh-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl",
            !p.hasil && "h-[min(60rem,calc(100dvh-1.5rem))]",
          )}
        >
          <MotionConfig reducedMotion="user">
            <KepalaDaftar p={p} />
            <BadanDaftar p={p} onLengkapi={onLengkapi} onCetak={() => setCetak(true)} onSelesai={onClose} />
            {!p.hasil && <KakiDaftar p={p} />}
          </MotionConfig>
          {p.tanyaBuang && (
            <KonfirmasiBuang
              judul={JUDUL_BUANG_DAFTAR}
              isian={[DRAF_DAFTAR.nama]}
              onBuang={p.buangIsian}
              onBatal={p.lanjutMengisi}
            />
          )}
        </DialogContent>
      </Dialog>
      {cetak && p.hasil && <SepPrintModal kunjungan={p.hasil} onClose={() => setCetak(false)} />}
    </>
  );
}
