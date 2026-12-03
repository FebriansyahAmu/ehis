"use client";

// Keputusan opsi grouping stage 2 — top-up iDRG (C-M10 · topup_options) atau special CMG INA-CBG
// (special_cmg_option: prosthesis, prosedur, obat, investigasi). Opsi datang dari stage 1; koder memilih yang
// benar-benar didukung dokumen layanan. Tidak memilih apa pun = tolak semua (keputusan juga, wajib diambil
// sebelum final).
// • Tiap opsi = <label> kartu dengan checkbox sebagai anak langsung (klik di mana saja di kartu); terpilih
//   hanya mengubah latar & ring (box-shadow) — tanpa perubahan border/padding/tebal huruf (tanpa geser tata letak).
// • Fokus awal di opsi pertama; ringkasan tarif di <output> (diumumkan sopan saat berubah).
// • Dialog menjalankan stage 2 sendiri; galat tampil di dalam dialog, isian tetap.
// Komponen shadcn: Dialog · Button · Spinner.

import { useState } from "react";
import { ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { groupingKlaim } from "@/lib/api/eklaim/klaim";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { angka, rp } from "../shared/klaimLabel";
import { GalatSederhana, pesanGalat } from "../shared/klaimUi";
import { NAMA_SISTEM, runTerakhir, stage1Terakhir, type SistemKoding } from "./kodingDraft";

const OPSI: Record<SistemKoding, { nama: string; jamak: string }> = {
  idrg: { nama: "top-up", jamak: "Top-up" },
  inacbg: { nama: "special CMG", jamak: "Special CMG" },
};

function IsiOpsi({
  sistem,
  klaim,
  modeContoh,
  proses,
  setProses,
  onTutup,
  onBerhasil,
}: {
  sistem: SistemKoding;
  klaim: KlaimDetailDTO;
  modeContoh: boolean;
  proses: boolean;
  setProses: (b: boolean) => void;
  onTutup: () => void;
  onBerhasil: (k: KlaimDetailDTO, pilihan: string[]) => void;
}) {
  const nama = NAMA_SISTEM[sistem];
  const label = OPSI[sistem];
  const s1 = stage1Terakhir(klaim, sistem);
  const akhir = runTerakhir(klaim, sistem);
  const opsi = s1?.opsi ?? [];
  const [pilih, setPilih] = useState<string[]>(akhir?.stage === 2 ? akhir.pilihan : []);
  const [galat, setGalat] = useState<string | null>(null);

  const dasar = s1?.tarif ?? 0;
  const tambah = opsi.filter((o) => pilih.includes(o.kode)).reduce((a, o) => a + o.tarif, 0);

  const ubah = (kode: string, centang: boolean) =>
    setPilih((p) => (centang ? opsi.map((o) => o.kode).filter((k) => k === kode || p.includes(k)) : p.filter((k) => k !== kode)));

  const simpan = async () => {
    if (proses) return;
    setProses(true);
    setGalat(null);
    try {
      const k = await groupingKlaim(klaim.id, { sistem, stage: 2, pilihan: pilih, expectedVersion: klaim.version });
      onBerhasil(k, pilih);
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  };

  return (
    <>
      <DialogHeader className="gap-1.5">
        <span aria-hidden="true" className="mb-1 flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
          <ListChecks className="size-4" />
        </span>
        <DialogTitle className="text-sm">
          Pilih {label.nama} {nama}
        </DialogTitle>
        <DialogDescription className="text-xs tabular-nums">
          Grouper memberi {angka(opsi.length)} opsi {label.nama} untuk {s1?.kode} · {s1?.deskripsi.toLowerCase()}. Pilih hanya
          yang didukung dokumen layanan; tanpa pilihan = tolak semua.
        </DialogDescription>
      </DialogHeader>

      <fieldset className="flex flex-col gap-2" disabled={proses}>
        <legend className="sr-only">Opsi {label.nama}</legend>
        {opsi.map((o, i) => (
          <label
            key={o.kode}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl bg-white px-3 py-2.5 ring-1 ring-slate-200 transition-colors",
              "hover:bg-slate-50 has-checked:bg-teal-50 has-checked:ring-2 has-checked:ring-teal-500",
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600",
              "has-disabled:cursor-wait has-disabled:opacity-70",
            )}
          >
            <input
              type="checkbox"
              autoFocus={i === 0}
              checked={pilih.includes(o.kode)}
              onChange={(e) => ubah(o.kode, e.target.checked)}
              className="mt-0.5 size-3.5 shrink-0 accent-teal-600 outline-none"
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-xs font-medium">{o.deskripsi}</span>
              <span className="text-[11px] text-muted-foreground tabular-nums">{o.kode}</span>
            </span>
            <span className="shrink-0 text-xs font-semibold text-teal-900 tabular-nums">+{rp(o.tarif)}</span>
          </label>
        ))}
      </fieldset>

      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-xl bg-slate-50 px-3 py-2.5 text-xs tabular-nums">
        <dt className="text-muted-foreground">Tarif dasar {nama}</dt>
        <dd className="text-right">{rp(dasar)}</dd>
        <dt className="text-muted-foreground">
          {label.jamak} dipilih ({angka(pilih.length)})
        </dt>
        <dd className="text-right">+{rp(tambah)}</dd>
        <dt className="border-t border-slate-200 pt-1 font-semibold">Tarif {nama}</dt>
        <dd className="border-t border-slate-200 pt-1 text-right font-semibold">
          <output>{rp(dasar + tambah)}</output>
        </dd>
      </dl>

      {galat && <GalatSederhana judul={`Pilihan ${label.nama} gagal disimpan`} pesan={galat} />}
      {modeContoh && <p className="text-[11px] text-muted-foreground">Mode data contoh: grouping stage 2 berjalan di browser ini.</p>}

      <DialogFooter>
        <Button type="button" variant="outline" size="sm" onClick={onTutup} aria-disabled={proses || undefined} className="aria-disabled:opacity-50">
          Batal
        </Button>
        <Button type="button" size="sm" onClick={() => void simpan()} aria-disabled={proses || undefined} className="aria-disabled:cursor-wait">
          {proses && <Spinner className="size-3.5" aria-hidden="true" />}
          {proses ? "Menyimpan…" : pilih.length === 0 ? `Tolak semua ${label.nama}` : `Simpan pilihan (${angka(pilih.length)})`}
        </Button>
      </DialogFooter>
    </>
  );
}

export default function PilihOpsiGroupingDialog({
  sistem,
  klaim,
  modeContoh,
  onTutup,
  onBerhasil,
}: {
  sistem: SistemKoding;
  /** null = tertutup. */
  klaim: KlaimDetailDTO | null;
  modeContoh: boolean;
  onTutup: () => void;
  onBerhasil: (k: KlaimDetailDTO, pilihan: string[]) => void;
}) {
  const [proses, setProses] = useState(false);
  return (
    <Dialog
      open={klaim !== null}
      onOpenChange={(buka) => {
        if (!buka && !proses) onTutup();
      }}
    >
      <DialogContent data-accent="teal" className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto overscroll-contain sm:max-w-lg">
        {klaim && (
          <IsiOpsi
            key={`${sistem}|${klaim.id}|${klaim.version}`}
            sistem={sistem}
            klaim={klaim}
            modeContoh={modeContoh}
            proses={proses}
            setProses={setProses}
            onTutup={() => !proses && onTutup()}
            onBerhasil={onBerhasil}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
