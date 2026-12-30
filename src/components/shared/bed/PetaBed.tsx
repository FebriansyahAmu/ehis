import { useMemo, useState, type ReactNode } from "react";
import { BedDouble, X } from "lucide-react";
import { CariCepat } from "@/components/shared/landing/CariCepat";
import { Segmen, SENTUH, type OpsiSegmen } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { hitungBed, type KeadaanBed } from "@/lib/ruangan/okupansi";
import { dalamKelompok, saringPeta, SEMUA, type RuanganPeta, type SaringanPeta } from "@/lib/ruangan/petaBed";
import { IkonKelas, KelasChip } from "./KelasChip";
import { KomposisiBar } from "./KomposisiBar";
import { NADA_BED, NADA_KELAS } from "./nadaBed";
import { UbinBed } from "./UbinBed";
import type { KeadaanPeta } from "./usePetaBed";

const KEADAAN_DISARING: readonly KeadaanBed[] = ["available", "occupied", "reserved"];

interface IsiProps {
  judul: string;
  keterangan: string;
  lencana?: ReactNode;
  labelKelompok: string;
  semuaKelompok: string;
  kelompok: readonly OpsiSegmen<string>[];
  ruangan: readonly RuanganPeta[];
}

function SatuRuangan({ ruangan: { id, nama, kode, kelas, bed } }: { ruangan: RuanganPeta }) {
  const { occupied, reserved, available, active } = hitungBed(bed);
  const idNama = `peta-${id}`;
  return (
    <section aria-labelledby={idNama} className="rounded-xl bg-white p-3 shadow-xs">
      <header className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <IkonKelas kelas={kelas} />
        <h3 id={idNama} className="text-[13px] font-semibold text-slate-900">{nama}</h3>
        {kode && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 tabular-nums">{kode}</span>}
        {nama !== NADA_KELAS[kelas].label && <KelasChip kelas={kelas} className="text-slate-500" />}
        <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">
          {occupied}/{active} terisi{reserved > 0 && <> · <span className="text-amber-700">{reserved} dipesan</span></>} · <span className="text-emerald-700">{available} tersedia</span>
        </span>
      </header>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2">
        {bed.map((b) => <li key={b.id}><UbinBed bed={b} /></li>)}
      </ul>
    </section>
  );
}

function IsiPeta({ judul, keterangan, lencana, labelKelompok, semuaKelompok, kelompok, ruangan, awal }: IsiProps & { awal: KeadaanPeta }) {
  const [saringan, setSaringan] = useState<SaringanPeta>({ cari: "", kelompok: awal.kelompok, status: awal.status });
  const ubah = (perubahan: Partial<SaringanPeta>) => setSaringan((s) => ({ ...s, ...perubahan }));
  const hapus = () => setSaringan({ cari: "", kelompok: SEMUA, status: SEMUA });

  const semua = useMemo(() => hitungBed(ruangan.flatMap(({ bed }) => bed)), [ruangan]);
  const perKeadaan = useMemo(() => hitungBed(dalamKelompok(ruangan, saringan.kelompok).flatMap(({ bed }) => bed)), [ruangan, saringan.kelompok]);
  const tampil = useMemo(() => saringPeta(ruangan, saringan), [ruangan, saringan]);
  const jumlahTampil = tampil.reduce((n, { bed }) => n + bed.length, 0);
  const tersaring = saringan.cari.trim() !== "" || saringan.status !== SEMUA || saringan.kelompok !== SEMUA;

  return (
    <>
      <header className="shrink-0 bg-white px-4 pt-3.5 pb-3 shadow-xs sm:px-5">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BedDouble className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-sm font-semibold text-slate-900">{judul}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">{keterangan}</DialogDescription>
          </div>
          {lencana}
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon-xs" aria-label="Tutup peta tempat tidur" className={SENTUH}>
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </div>
        <KomposisiBar hitungan={semua} className="mt-3" />
      </header>

      <div role="group" aria-label="Saringan peta" className="flex shrink-0 flex-wrap items-center gap-2 px-4 py-2.5 sm:px-5">
        <CariCepat label="Cari bed, ruangan, atau pasien" nilai={saringan.cari} onUbah={(cari) => ubah({ cari })} />
        <Segmen
          label="Saring keadaan bed"
          value={saringan.status}
          onChange={(status) => ubah({ status })}
          opsi={[
            { value: SEMUA, label: "Semua", n: perKeadaan.total },
            ...KEADAAN_DISARING.map((k) => ({ value: k, label: NADA_BED[k].label, n: perKeadaan[k], dot: NADA_BED[k].bar })),
          ]}
        />
        {kelompok.length > 1 && (
          <Segmen
            label={labelKelompok}
            value={saringan.kelompok}
            onChange={(pilihan) => ubah({ kelompok: pilihan })}
            opsi={[{ value: SEMUA, label: semuaKelompok }, ...kelompok]}
          />
        )}
        <p role="status" className="ml-auto text-[11px] text-muted-foreground tabular-nums">
          {tersaring ? `${jumlahTampil} dari ${semua.total} tempat tidur` : `${semua.total} tempat tidur`}
        </p>
      </div>

      <div className="relative flex-1 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-5">
        {tampil.length === 0 ? (
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon"><BedDouble aria-hidden="true" /></EmptyMedia>
              <EmptyTitle className="text-sm">{tersaring ? "Tidak ada tempat tidur yang cocok" : "Belum ada tempat tidur"}</EmptyTitle>
              <EmptyDescription className="text-xs">{tersaring ? "Ubah kata kunci atau saringan." : "Bed ditambahkan di master Unit & Ruangan."}</EmptyDescription>
            </EmptyHeader>
            {tersaring && (
              <EmptyContent><Button type="button" variant="outline" size="xs" onClick={hapus}>Hapus saringan</Button></EmptyContent>
            )}
          </Empty>
        ) : (
          <div className="flex flex-col gap-3">{tampil.map((r) => <SatuRuangan key={r.id} ruangan={r} />)}</div>
        )}
      </div>
    </>
  );
}

export function PetaBed({ aksen, peta, onOpenChange, ...isi }: IsiProps & {
  aksen: "emerald" | "teal";
  peta: KeadaanPeta;
  onOpenChange: (buka: boolean) => void;
}) {
  return (
    <Dialog open={peta.buka} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-accent={aksen}
        className="inset-3 flex w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-xl border-0 bg-slate-50 p-0 sm:max-w-none md:inset-6"
      >
        <IsiPeta key={peta.kunci} awal={peta} {...isi} />
      </DialogContent>
    </Dialog>
  );
}
