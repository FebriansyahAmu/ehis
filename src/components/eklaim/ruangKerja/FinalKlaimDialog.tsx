"use client";

// Konfirmasi final klaim (C-A12 · claim_final) atau buka final klaim (reedit_claim).
// • Final: isi = apa yang dikunci (INA-CBG = dasar pembayaran, iDRG, tarif RS + selisih) dan syarat RME yang
//   masih peringatan (belum memblokir sebelum bulan wajib). Gerbang kepatuhan dicek ULANG di server — bila
//   ditolak, alasannya tampil di dialog. Bukan tindakan merusak (bisa dibuka lagi) → fokus awal di tombol utama.
// • Buka: klaim kembali ke "INA-CBG final"; perlu final ulang sebelum dikirim. Fokus awal di "Batal".
// Komponen shadcn: Dialog · Button · Spinner.

import { useState } from "react";
import { AlertTriangle, LockOpen, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { finalKlaim, reeditKlaim } from "@/lib/api/eklaim/klaim";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { rp } from "../shared/klaimLabel";
import { GalatSederhana, pesanGalat } from "../shared/klaimUi";

export type AksiFinalKlaim = "final" | "buka";

function Ringkasan({ klaim }: { klaim: KlaimDetailDTO }) {
  const { idrg, inacbg } = klaim;
  const selisih = inacbg ? inacbg.tarif - klaim.tarifRsBruto : 0;
  return (
    <div className="flex flex-col gap-2.5 rounded-xl bg-teal-50/60 px-3.5 py-3 ring-1 ring-teal-100">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <span className="text-xs text-muted-foreground">Dibayar (INA-CBG)</span>
        <span className="text-sm font-semibold tabular-nums">{inacbg ? rp(inacbg.tarif) : "—"}</span>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-teal-100 pt-2 text-[11px]">
        <dt className="text-muted-foreground">No. SEP</dt>
        <dd className="tabular-nums">{klaim.noSep}</dd>
        <dt className="text-muted-foreground">INA-CBG</dt>
        <dd className="tabular-nums">
          <span className="font-semibold">{inacbg?.kode ?? "—"}</span> {inacbg?.deskripsi}
        </dd>
        <dt className="text-muted-foreground">iDRG</dt>
        <dd className="tabular-nums">
          <span className="font-semibold">{idrg?.kode ?? "—"}</span> {idrg ? `· ${rp(idrg.tarif)}` : ""}
        </dd>
        <dt className="text-muted-foreground">Tarif RS</dt>
        <dd className="tabular-nums">
          {rp(klaim.tarifRsBruto)}{" "}
          {inacbg && (
            <span className={cn("font-medium", selisih >= 0 ? "text-emerald-800" : "text-rose-800")}>
              ({selisih >= 0 ? "surplus" : "defisit"} {rp(Math.abs(selisih))})
            </span>
          )}
        </dd>
      </dl>
    </div>
  );
}

function IsiDialog({
  aksi,
  klaim,
  modeContoh,
  proses,
  setProses,
  onTutup,
  onBerhasil,
}: {
  aksi: AksiFinalKlaim;
  klaim: KlaimDetailDTO;
  modeContoh: boolean;
  proses: boolean;
  setProses: (b: boolean) => void;
  onTutup: () => void;
  onBerhasil: (k: KlaimDetailDTO) => void;
}) {
  const [galat, setGalat] = useState<string | null>(null);
  const final = aksi === "final";
  const peringatan = klaim.kesiapan.syarat.filter((s) => s.status === "peringatan");

  const jalankan = async () => {
    if (proses) return;
    setProses(true);
    setGalat(null);
    try {
      const fn = final ? finalKlaim : reeditKlaim;
      onBerhasil(await fn(klaim.id, { expectedVersion: klaim.version }));
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  };

  return (
    <>
      <DialogHeader className="gap-1.5">
        <span
          aria-hidden="true"
          className={cn("mb-1 flex size-8 items-center justify-center rounded-lg", final ? "bg-teal-50 text-teal-700" : "bg-amber-50 text-amber-700")}
        >
          {final ? <ShieldCheck className="size-4" /> : <LockOpen className="size-4" />}
        </span>
        <DialogTitle className="text-sm">
          {final ? "Final klaim" : "Buka final klaim"} {klaim.pasien.nama}?
        </DialogTitle>
        <DialogDescription className="text-xs">
          {final
            ? "Klaim dikunci di E-Klaim dan siap dikirim ke pusat data Kemenkes & BPJS. Syarat kepatuhan diperiksa ulang oleh server saat final. Bisa dibuka lagi sebelum dikirim."
            : "Status final klaim dibatalkan; klaim kembali ke INA-CBG final. Untuk mengubah koding, re-edit INA-CBG atau iDRG sesudahnya. Klaim perlu final ulang sebelum dikirim."}
        </DialogDescription>
      </DialogHeader>

      {final && <Ringkasan klaim={klaim} />}

      {final && peringatan.length > 0 && (
        <div className="flex gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5 text-amber-950">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
          <div className="flex flex-col gap-1 text-[11px]">
            <p className="text-xs font-semibold">Peringatan — belum memblokir untuk bulan layanan ini</p>
            <ul className="flex list-disc flex-col gap-0.5 pl-4">
              {peringatan.map((s) => (
                <li key={s.kode}>{s.keterangan}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {!final && klaim.kirim.status !== "belum" && (
        <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] text-muted-foreground">
          Status pengiriman yang tertunda dikosongkan — kirim lagi sesudah klaim final ulang.
        </p>
      )}

      {galat && <GalatSederhana judul={final ? "Final klaim ditolak" : "Buka final klaim gagal"} pesan={galat} />}
      {modeContoh && <p className="text-[11px] text-muted-foreground">Mode data contoh: hanya mengubah data contoh di browser ini.</p>}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          size="sm"
          autoFocus={!final}
          onClick={onTutup}
          aria-disabled={proses || undefined}
          className="aria-disabled:opacity-50"
        >
          Batal
        </Button>
        <Button
          type="button"
          size="sm"
          autoFocus={final}
          onClick={() => void jalankan()}
          aria-disabled={proses || undefined}
          className={cn(
            "text-white aria-disabled:cursor-wait",
            final ? "bg-teal-700 hover:bg-teal-800 focus-visible:ring-teal-700/40" : "bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-600/40",
          )}
        >
          {proses ? <Spinner className="size-3.5" aria-hidden="true" /> : final ? <ShieldCheck aria-hidden="true" /> : <LockOpen aria-hidden="true" />}
          {proses ? (final ? "Memfinalkan…" : "Membuka…") : final ? "Final klaim" : "Buka final klaim"}
        </Button>
      </DialogFooter>
    </>
  );
}

export default function FinalKlaimDialog({
  aksi,
  klaim,
  modeContoh,
  onTutup,
  onBerhasil,
}: {
  aksi: AksiFinalKlaim;
  /** null = tertutup. */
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
      <DialogContent
        data-accent="teal"
        showCloseButton={!proses}
        onInteractOutside={(e) => proses && e.preventDefault()}
        onEscapeKeyDown={(e) => proses && e.preventDefault()}
        className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto overscroll-contain sm:max-w-md"
      >
        {klaim && (
          <IsiDialog
            key={`${aksi}|${klaim.id}|${klaim.version}`}
            aksi={aksi}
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
