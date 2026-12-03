"use client";

// Konfirmasi final iDRG (C-A08 · idrg_grouper_final). Bukan tindakan merusak (bisa dibuka lagi lewat
// re-edit), jadi fokus awal di tombol utama. Isi = apa yang difinalkan (kode DRG, tarif, diagnosa utama,
// jumlah kode, top-up) + peringatan RME yang belum memblokir (Encounter SATUSEHAT, TTE, NIK) + akibatnya:
// koding & grouping iDRG terkunci, langkah berikutnya import ke INA-CBG.
// Komponen shadcn: Dialog · Button · Spinner · Badge (BadgeNada).

import { useState } from "react";
import { AlertTriangle, BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { finalIdrg } from "@/lib/api/eklaim/klaim";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { SYARAT_LABEL, angka, labelBulan, rp } from "../shared/klaimLabel";
import { GalatSederhana, pesanGalat } from "../shared/klaimUi";
import { runTerakhir, stage1Terakhir } from "./kodingDraft";

function IsiFinal({
  klaim,
  modeContoh,
  proses,
  setProses,
  onTutup,
  onBerhasil,
}: {
  klaim: KlaimDetailDTO;
  modeContoh: boolean;
  proses: boolean;
  setProses: (b: boolean) => void;
  onTutup: () => void;
  onBerhasil: (k: KlaimDetailDTO) => void;
}) {
  const [galat, setGalat] = useState<string | null>(null);
  const hasil = klaim.idrg;
  const dx = klaim.koding.filter((i) => i.sistem === "idrg" && i.jenis === "dx").sort((a, b) => a.urutan - b.urutan);
  const nPx = klaim.koding.filter((i) => i.sistem === "idrg" && i.jenis === "px").length;
  const akhir = runTerakhir(klaim);
  const s1 = stage1Terakhir(klaim);
  const topup = akhir?.stage === 2 && s1 ? s1.opsi.filter((o) => akhir.pilihan.includes(o.kode)) : [];
  const peringatan = klaim.kesiapan.syarat.filter((s) => s.status === "peringatan");

  const final = async () => {
    if (proses) return;
    setProses(true);
    setGalat(null);
    try {
      onBerhasil(await finalIdrg(klaim.id, { expectedVersion: klaim.version }));
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  };

  return (
    <>
      <DialogHeader className="gap-1.5">
        <span aria-hidden="true" className="mb-1 flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
          <BadgeCheck className="size-4" />
        </span>
        <DialogTitle className="text-sm">Final iDRG {klaim.pasien.nama}?</DialogTitle>
        <DialogDescription className="text-xs">
          Koding &amp; grouping iDRG dikunci. Sesudah ini koding diimpor ke INA-CBG untuk grouping tarif yang dibayar. Bisa
          dibuka lagi lewat re-edit iDRG sebelum klaim final.
        </DialogDescription>
      </DialogHeader>

      {hasil && (
        <div className="flex flex-col gap-2.5 rounded-xl bg-emerald-50/60 px-3.5 py-3 ring-1 ring-emerald-100">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span className="text-lg font-semibold text-emerald-950 tabular-nums">{hasil.kode}</span>
            <span className="text-sm font-semibold tabular-nums">{rp(hasil.tarif)}</span>
          </div>
          <p className="text-xs text-foreground/80">{hasil.deskripsi}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-emerald-100 pt-2 text-[11px]">
            <dt className="text-muted-foreground">Diagnosa utama</dt>
            <dd className="tabular-nums">
              {dx[0] ? (
                <>
                  <span className="font-semibold">{dx[0].kode}</span> {dx[0].deskripsi}
                </>
              ) : (
                "—"
              )}
            </dd>
            <dt className="text-muted-foreground">Koding</dt>
            <dd className="tabular-nums">
              {angka(dx.length)} diagnosa · {angka(nPx)} prosedur
            </dd>
            {s1 && s1.opsi.length > 0 && (
              <>
                <dt className="text-muted-foreground">Top-up</dt>
                <dd className="tabular-nums">{topup.length ? topup.map((o) => `${o.kode} (+${rp(o.tarif)})`).join(", ") : "Ditolak semua"}</dd>
              </>
            )}
          </dl>
        </div>
      )}

      {peringatan.length > 0 && (
        <div className="flex gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5 text-amber-950">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
          <div className="flex flex-col gap-1 text-[11px]">
            <p className="text-xs font-semibold">Peringatan RME — belum memblokir</p>
            <ul className="flex list-disc flex-col gap-0.5 pl-4">
              {peringatan.map((s) => (
                <li key={s.kode}>
                  <span className="font-medium">{SYARAT_LABEL[s.kode]}:</span> {s.keterangan}
                </li>
              ))}
            </ul>
            <p className="text-amber-900/80">
              Bulan layanan {labelBulan(klaim.tenggat.bulanLayanan)} masih masa transisi; mulai bulan layanan Juni 2027 syarat ini
              memblokir final klaim.
            </p>
          </div>
        </div>
      )}

      {galat && <GalatSederhana judul="Final iDRG gagal" pesan={galat} />}
      {modeContoh && <p className="text-[11px] text-muted-foreground">Mode data contoh: final iDRG hanya di browser ini.</p>}

      <DialogFooter>
        <Button type="button" variant="outline" size="sm" onClick={onTutup} aria-disabled={proses || undefined} className="aria-disabled:opacity-50">
          Batal
        </Button>
        <Button
          type="button"
          size="sm"
          autoFocus
          onClick={() => void final()}
          aria-disabled={proses || undefined}
          className="bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-600/40 aria-disabled:cursor-wait"
        >
          {proses ? <Spinner className="size-3.5" aria-hidden="true" /> : <BadgeCheck aria-hidden="true" />}
          {proses ? "Memfinalkan…" : "Final iDRG"}
        </Button>
      </DialogFooter>
    </>
  );
}

export default function FinalIdrgDialog({
  klaim,
  modeContoh,
  onTutup,
  onBerhasil,
}: {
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
      <DialogContent data-accent="teal" className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto overscroll-contain sm:max-w-md">
        {klaim && (
          <IsiFinal
            key={`${klaim.id}|${klaim.version}`}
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
