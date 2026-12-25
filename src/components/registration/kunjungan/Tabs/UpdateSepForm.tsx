"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowRight, FileWarning, Info, RotateCcw, ShieldOff, TriangleAlert, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KosongData } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { UUID_RE } from "@/components/registration/patient/dasbor/dasborShared";
import { useMuat } from "@/hooks/useMuat";
import { getKunjungan } from "@/lib/api/kunjungan";
import type { KunjunganRecord } from "@/lib/data";
import type { KunjunganDTO, SepDTO } from "@/lib/schemas/kunjungan";
import { cn } from "@/lib/ui/utils";
import type { KunjunganTabId } from "../KunjunganTabs";
import { Catatan } from "./kecelakaan/kecelakaanShared";
import { KepalaTab, berpenjaminBpjs } from "./KepalaTab";
import { FormUpdateSep } from "./updateSep/FormUpdateSep";
import { DRAF_UPDATE_SEP, KEPALA_UPDATE_SEP } from "./updateSep/updateSepTypes";

interface PropsTab {
  kunjungan: KunjunganRecord;
  onNavigate?: (id: KunjunganTabId) => void;
}

function TanpaSep({
  kunjungan, ikon, judul, deskripsi, children,
}: {
  kunjungan: KunjunganRecord;
  ikon: LucideIcon;
  judul: string;
  deskripsi: string;
  children?: ReactNode;
}) {
  useEffect(() => DRAF_UPDATE_SEP.buang(kunjungan.id), [kunjungan.id]);

  return (
    <>
      <KepalaTab {...KEPALA_UPDATE_SEP} kunjungan={kunjungan} />
      <Card className={cn(KARTU, "rounded-xl shadow-xs")}>
        <KosongData ikon={ikon} judul={judul} deskripsi={deskripsi}>{children}</KosongData>
      </Card>
    </>
  );
}

function TombolUbahPenjamin({ onNavigate }: Pick<PropsTab, "onNavigate">) {
  if (!onNavigate) return null;
  return (
    <Button type="button" size="xs" onClick={() => onNavigate("penjamin")} className={SENTUH}>
      Buka Ubah Penjamin
      <ArrowRight aria-hidden="true" />
    </Button>
  );
}

function BelumTerbit({ kunjungan, data, onNavigate }: PropsTab & { data: KunjunganDTO }) {
  const batal = data.sep?.status === "Batal";
  const gagal = data.sepError;
  return (
    <TanpaSep
      kunjungan={kunjungan}
      ikon={FileWarning}
      judul={batal ? "SEP sudah dibatalkan" : "SEP belum terbit"}
      deskripsi={
        gagal
          ? `Penerbitan terakhir ditolak BPJS (${gagal.code}: ${gagal.message}). Terbitkan ulang lewat tab Ubah Penjamin.`
          : "Tab ini memperbarui SEP yang sudah terbit. Terbitkan SEP lewat tab Ubah Penjamin."
      }
    >
      {!batal && <TombolUbahPenjamin onNavigate={onNavigate} />}
    </TanpaSep>
  );
}

function SepKunjungan({ kunjungan, onNavigate }: PropsTab) {
  const ambil = useCallback((signal: AbortSignal) => getKunjungan(kunjungan.id, signal), [kunjungan.id]);
  const { data, galat, memuat, muat } = useMuat(ambil);
  const [diperbarui, setDiperbarui] = useState<SepDTO | null>(null);

  if (memuat || (!data && !galat)) {
    return (
      <>
        <KepalaTab {...KEPALA_UPDATE_SEP} kunjungan={kunjungan} />
        <div aria-busy="true" aria-label="Memuat SEP" className="flex flex-col gap-3">
          <Skeleton className="h-32 rounded-xl" />
          <div className="grid gap-3 @4xl:grid-cols-[minmax(0,1fr)_18rem]">
            <Skeleton className="h-72 rounded-xl" />
            <Skeleton className="h-48 rounded-xl" />
          </div>
        </div>
      </>
    );
  }

  if (galat || !data) {
    return (
      <>
        <KepalaTab {...KEPALA_UPDATE_SEP} kunjungan={kunjungan} />
        <Catatan
          nada="rose"
          ikon={TriangleAlert}
          peran="alert"
          judul="Data SEP gagal dimuat"
          aksi={
            <Button type="button" variant="outline" size="xs" onClick={() => void muat()} className={SENTUH}>
              <RotateCcw aria-hidden="true" />
              Coba lagi
            </Button>
          }
        >
          {galat}
        </Catatan>
      </>
    );
  }

  const sep = diperbarui ?? data.sep;
  if (sep?.status !== "Terbit") return <BelumTerbit kunjungan={kunjungan} data={data} onNavigate={onNavigate} />;

  return (
    <FormUpdateSep
      kunjungan={kunjungan}
      sep={sep}
      asal={data}
      onTersimpan={setDiperbarui}
      onMuatUlang={() => {
        setDiperbarui(null);
        void muat();
      }}
      onNavigate={onNavigate}
    />
  );
}

export function UpdateSEPForm({ kunjungan, onNavigate }: PropsTab) {
  const bpjs = berpenjaminBpjs(kunjungan);
  const diServer = UUID_RE.test(kunjungan.id);

  return (
    <div data-accent="emerald" className="@container flex w-full flex-col gap-4 text-foreground">
      {!bpjs ? (
        <TanpaSep
          kunjungan={kunjungan}
          ikon={ShieldOff}
          judul="Bukan peserta BPJS Kesehatan"
          deskripsi="SEP hanya ada pada kunjungan berpenjamin BPJS. Ganti penjamin bila pasien memakai BPJS."
        >
          <TombolUbahPenjamin onNavigate={onNavigate} />
        </TanpaSep>
      ) : diServer ? (
        <SepKunjungan kunjungan={kunjungan} onNavigate={onNavigate} />
      ) : (
        <TanpaSep
          kunjungan={kunjungan}
          ikon={Info}
          judul="Pasien demo"
          deskripsi={kunjungan.noSEP ? `SEP contoh ${kunjungan.noSEP} tidak tersimpan di server, jadi tidak bisa diperbarui.` : "Data demo tidak punya SEP di server."}
        />
      )}
    </div>
  );
}
