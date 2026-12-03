"use client";

// Re-edit iDRG (C-A08 · idrg_grouper_reedit) atau re-edit INA-CBG (C-A11 · inacbg_grouper_reedit).
// • iDRG: membuka kunci iDRG. Bila klaim sudah diimpor ke INA-CBG, koding & hasil INA-CBG IKUT GUGUR
//   (harus diimpor & di-grouping ulang) — dialog menyebut apa yang akan hilang.
// • INA-CBG: membuka kunci INA-CBG; koding & hasil grouping tetap, hanya final yang dibatalkan.
// Fokus awal di "Batal" (aksi aman) karena status final dibatalkan.
// Komponen shadcn: Dialog · Button · Spinner.

import { useState } from "react";
import { PencilLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { reeditIdrg, reeditInacbg } from "@/lib/api/eklaim/klaim";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { angka, rp } from "../shared/klaimLabel";
import { GalatSederhana, pesanGalat } from "../shared/klaimUi";
import { NAMA_SISTEM, type SistemKoding } from "./kodingDraft";

function AkibatIdrg({ klaim }: { klaim: KlaimDetailDTO }) {
  const nInacbg = klaim.koding.filter((i) => i.sistem === "inacbg").length;
  if (nInacbg === 0 && klaim.inacbg === null)
    return (
      <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] text-muted-foreground">
        Belum ada koding INA-CBG — tidak ada pekerjaan lain yang hilang.
      </p>
    );
  return (
    <div className="rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] text-amber-950">
      <p className="text-xs font-semibold">Pekerjaan INA-CBG ikut gugur</p>
      <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-4 tabular-nums">
        {nInacbg > 0 && <li>{angka(nInacbg)} kode koding INA-CBG dihapus</li>}
        {klaim.inacbg && (
          <li>
            Hasil INA-CBG {klaim.inacbg.kode} ({klaim.inacbg.valid ? rp(klaim.inacbg.tarif) : "tidak valid"}) dihapus
          </li>
        )}
        <li>Import ke INA-CBG &amp; grouping INA-CBG harus diulang</li>
      </ul>
    </div>
  );
}

function IsiReedit({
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
  onBerhasil: (k: KlaimDetailDTO) => void;
}) {
  const [galat, setGalat] = useState<string | null>(null);
  const nama = NAMA_SISTEM[sistem];
  const hasil = sistem === "idrg" ? klaim.idrg : klaim.inacbg;

  const buka = async () => {
    if (proses) return;
    setProses(true);
    setGalat(null);
    try {
      const jalankan = sistem === "idrg" ? reeditIdrg : reeditInacbg;
      onBerhasil(await jalankan(klaim.id, { expectedVersion: klaim.version }));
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
          <PencilLine className="size-4" />
        </span>
        <DialogTitle className="text-sm">
          Buka kembali {nama} {klaim.pasien.nama}?
        </DialogTitle>
        <DialogDescription className="text-xs tabular-nums">
          Final {nama} {hasil?.kode} dibatalkan supaya koding &amp; grouping {nama} bisa diubah. Sesudah selesai, grouping dan
          final {nama} perlu diulang.
        </DialogDescription>
      </DialogHeader>

      {sistem === "idrg" ? (
        <AkibatIdrg klaim={klaim} />
      ) : (
        <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] text-muted-foreground">
          Koding dan hasil grouping INA-CBG tetap tersimpan — hanya status final yang dibuka. Koding iDRG tidak berubah.
        </p>
      )}

      {galat && <GalatSederhana judul={`Re-edit ${nama} gagal`} pesan={galat} />}
      {modeContoh && <p className="text-[11px] text-muted-foreground">Mode data contoh: hanya mengubah data contoh di browser ini.</p>}

      <DialogFooter>
        <Button type="button" variant="outline" size="sm" autoFocus onClick={onTutup} aria-disabled={proses || undefined} className="aria-disabled:opacity-50">
          Batal
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={() => void buka()}
          aria-disabled={proses || undefined}
          className="bg-amber-600 text-white hover:bg-amber-700 focus-visible:ring-amber-600/40 aria-disabled:cursor-wait"
        >
          {proses ? <Spinner className="size-3.5" aria-hidden="true" /> : <PencilLine aria-hidden="true" />}
          {proses ? "Membuka…" : `Re-edit ${nama}`}
        </Button>
      </DialogFooter>
    </>
  );
}

export default function ReeditDialog({
  sistem,
  klaim,
  modeContoh,
  onTutup,
  onBerhasil,
}: {
  sistem: SistemKoding;
  klaim: KlaimDetailDTO | null;
  modeContoh: boolean;
  onTutup: () => void;
  onBerhasil: (k: KlaimDetailDTO) => void;
}) {
  const [proses, setProses] = useState(false);
  return (
    <Dialog
      open={klaim !== null}
      onOpenChange={(buka) => {
        if (!buka && !proses) onTutup();
      }}
    >
      <DialogContent data-accent="teal" className="gap-4 overscroll-contain sm:max-w-md">
        {klaim && (
          <IsiReedit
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
