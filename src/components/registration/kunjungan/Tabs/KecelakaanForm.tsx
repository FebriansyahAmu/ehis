"use client";

import { useCallback, useState } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { UUID_RE } from "@/components/registration/patient/dasbor/dasborShared";
import { useMuat } from "@/hooks/useMuat";
import { getKecelakaan } from "@/lib/api/kecelakaan";
import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import type { KecelakaanDTO } from "@/lib/schemas/kecelakaan/kecelakaan";
import type { KunjunganTabId } from "../KunjunganTabs";
import { FormKecelakaan } from "./kecelakaan/FormKecelakaan";
import { Catatan } from "./kecelakaan/kecelakaanShared";
import { KEPALA_KECELAKAAN } from "./kecelakaan/kecelakaanTypes";
import { KepalaTab } from "./KepalaTab";

export function KecelakaanForm({
  kunjungan, patient, onNavigate,
}: {
  kunjungan: KunjunganRecord;
  patient: PatientMaster;
  onNavigate?: (id: KunjunganTabId) => void;
}) {
  const diServer = UUID_RE.test(kunjungan.id);
  const ambil = useCallback(
    async (signal: AbortSignal) => ({ rekam: diServer ? await getKecelakaan(kunjungan.id, signal) : null }),
    [diServer, kunjungan.id],
  );
  const { data, galat, memuat, muat } = useMuat(ambil);
  const [baru, setBaru] = useState<KecelakaanDTO | null>(null);

  return (
    <div data-accent="emerald" className="@container flex w-full flex-col gap-4 text-foreground">
      {data ? (
        <FormKecelakaan
          kunjungan={kunjungan}
          patient={patient}
          tersimpanDiServer={diServer}
          tersimpan={baru ?? data.rekam}
          onTersimpan={setBaru}
          onNavigate={onNavigate}
        />
      ) : (
        <>
          <KepalaTab {...KEPALA_KECELAKAAN} kunjungan={kunjungan} />
          {memuat || !galat ? (
            <div aria-busy="true" aria-label="Memuat data kecelakaan" className="flex flex-col gap-3">
              <div className="grid gap-2 @lg:grid-cols-3">
                {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
              </div>
              <Skeleton className="h-56 rounded-xl" />
              <Skeleton className="h-40 rounded-xl" />
            </div>
          ) : (
            <Catatan
              nada="rose"
              ikon={TriangleAlert}
              peran="alert"
              judul="Data kecelakaan gagal dimuat"
              aksi={
                <Button type="button" variant="outline" size="xs" onClick={() => void muat()} className={SENTUH}>
                  <RotateCcw aria-hidden="true" />
                  Coba lagi
                </Button>
              }
            >
              {galat} Form disembunyikan agar data tersimpan tidak tertimpa isian kosong.
            </Catatan>
          )}
        </>
      )}
    </div>
  );
}
