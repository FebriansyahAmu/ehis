"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { Catatan, TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { PilihHari } from "@/components/antrean/shared/PilihHari";
import { BagianKartu } from "@/components/shared/BagianKartu";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { DrafTerkunci } from "@/components/shared/draf/DrafTerkunci";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useSession } from "@/contexts/SessionContext";
import { adalahUuid } from "@/lib/core/uuid";
import { useAdaDraf, useDaftarDraf } from "@/lib/draf/simpananDraf";
import { susunJam } from "@/lib/intensif/pantau/lembar";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { DRAF_VITAL } from "../ttv/isianVital";
import { KoreksiCatatan } from "../ttv/KoreksiCatatan";
import { koreksiTandaVital } from "../ttv/useTandaVital";
import { useTargetKoreksi } from "../ttv/useTargetKoreksi";
import { CatatPantau } from "./CatatPantau";
import { DRAF_PANTAU, lanjutkanDrafVital } from "./isianPantau";
import { JamPantau } from "./JamPantau";
import { DRAF_RENCANA } from "./rencana/isianRencana";
import { KartuRencana } from "./rencana/KartuRencana";
import { TabelPantau, type IsiLembar } from "./TabelPantau";
import { useLembarPantau } from "./useLembarPantau";

export function LembarPantauTab({ kunjunganId }: { kunjunganId: string }) {
  return adalahUuid(kunjunganId)
    ? <LembarTersimpan kunjunganId={kunjunganId} />
    : <Catatan>Lembar pantau hanya tersedia untuk kunjungan yang terdaftar.</Catatan>;
}

function SakelarDitarik({ tampil, onUbah }: { tampil: boolean; onUbah: (tampil: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-center gap-1.5">
      <Switch id={id} size="sm" checked={tampil} onCheckedChange={onUbah} />
      <Label htmlFor={id} className="text-xs font-normal text-slate-700">Tampilkan yang dikoreksi</Label>
    </div>
  );
}

function LembarTersimpan({ kunjunganId }: { kunjunganId: string }) {
  const { can } = useSession();
  const [tanggal, setTanggal] = useState<string | null>(null);
  const [mencatat, setMencatat] = useState(false);
  const [tampilDitarik, setTampilDitarik] = useState(false);
  const [tersimpan, setTersimpan] = useState<string | null>(null);
  const { target, aksi, tutup } = useTargetKoreksi();
  const adaDraf = useAdaDraf(DRAF_PANTAU, kunjunganId);
  const drafVital = useDaftarDraf().find(({ kunci }) => kunci === DRAF_VITAL.kunci(kunjunganId));
  const { data, galat, muat, sesuai } = useLembarPantau(kunjunganId, tanggal);

  const galatMuatan = <GalatMuatan sebutan="Lembar pantau" adaData={sesuai} galat={galat} onUlang={() => void muat()} />;
  if (!data) return galat ? galatMuatan : <Skeleton aria-label="Memuat lembar pantau" className="h-96 rounded-xl" />;

  const { hariIni, tanggalAwal, mulaiAt, akhirAt, masukAt, rencana, acuan, terkini, baris } = data;
  const bolehMencatat = (masukAt !== null || adaDraf) && can("clinical.rekammedis", "create");
  const adaDitarik = baris.some(({ ditarik }) => ditarik);
  const isi: IsiLembar = {
    kunjunganId,
    jam: susunJam(tampilDitarik ? baris : baris.filter(({ ditarik }) => !ditarik), data),
    acuan,
    masukAt,
    aksi: can("clinical.rekammedis", "update") ? aksi : null,
  };

  function catat() {
    if (drafVital) lanjutkanDrafVital(drafVital);
    setMencatat(true);
  }

  return (
    <div data-accent="emerald" className="@container space-y-3">
      {galatMuatan}
      {rencana
        ? <KartuRencana kunjunganId={kunjunganId} rencana={rencana} lembar={data} muat={muat} />
        : <DrafTerkunci draf={[DRAF_RENCANA]} subjek={kunjunganId} alasan="Rencana pantau hanya untuk pasien yang sedang di ruang intensif." />}
      <BagianKartu
        judul="Lembar pantau"
        ket={sesuai && `${waktuSingkat(mulaiAt)} sampai ${waktuSingkat(akhirAt)}`}
        aksi={bolehMencatat && (
          <Button type="button" size="xs" className={cn(SENTUH, TOMBOL_UTAMA)} onClick={catat}>
            <Plus aria-hidden="true" />{adaDraf || drafVital ? "Lanjutkan isian" : "Catat pengukuran"}
          </Button>
        )}
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <PilihHari
            label="Tanggal lembar pantau"
            tanggal={tanggal ?? data.tanggal}
            hariIni={hariIni}
            min={tanggalAwal}
            onPilih={(hari) => setTanggal(hari === hariIni ? null : hari)}
          />
          {sesuai && adaDitarik && <SakelarDitarik tampil={tampilDitarik} onUbah={setTampilDitarik} />}
        </div>
        {!sesuai && !galat && <Skeleton aria-label="Memuat lembar pantau" className="h-96 rounded-lg" />}
        {sesuai && (
          <>
            <div className="hidden space-y-2 @3xl:block">
              <TabelPantau {...isi} kunciGulir={`${data.tanggal}:${baris.some(({ id }) => id === tersimpan) ? tersimpan : ""}`} />
              <p className="text-[11px]/relaxed text-slate-600">
                Tekan jam pengukuran untuk rinciannya. TN tidak dinilai, A dari jalur arteri, ± perkiraan.{masukAt && masukAt > mulaiAt && " Latar abu-abu sebelum masuk ruang intensif."}
              </p>
            </div>
            <div className="@3xl:hidden"><JamPantau {...isi} key={data.tanggal} /></div>
          </>
        )}
      </BagianKartu>
      {mencatat && <CatatPantau kunjunganId={kunjunganId} lembar={data} onTersimpan={setTersimpan} onTutup={() => setMencatat(false)} />}
      {target && <KoreksiCatatan target={target} acuan={acuan} terkini={terkini} onKoreksi={(id, koreksi) => koreksiTandaVital(kunjunganId, id, koreksi)} onTutup={tutup} />}
    </div>
  );
}
