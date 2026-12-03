"use client";

// Konfirmasi final INA-CBG (C-A11 · inacbg_grouper_final). Bukan tindakan merusak (bisa dibuka lagi lewat
// re-edit INA-CBG), jadi fokus awal di tombol utama. Isi = apa yang difinalkan: kode CBG, tarif kelas hak
// (dasar pembayaran), special CMG, diagnosa utama, dan selisih terhadap tarif RS (EKL-FR-D5) + peringatan
// yang belum memblokir final INA-CBG tetapi memblokir pengiriman (invoice belum Final, baris tarif RS belum
// terpetakan).
// Komponen shadcn: Dialog · Button · Spinner.

import { useState } from "react";
import { AlertTriangle, BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { finalInacbg } from "@/lib/api/eklaim/klaim";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { angka, rp } from "../shared/klaimLabel";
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
  const hasil = klaim.inacbg;
  const dx = klaim.koding.filter((i) => i.sistem === "inacbg" && i.jenis === "dx").sort((a, b) => a.urutan - b.urutan);
  const nPx = klaim.koding.filter((i) => i.sistem === "inacbg" && i.jenis === "px").length;
  const akhir = runTerakhir(klaim, "inacbg");
  const s1 = stage1Terakhir(klaim, "inacbg");
  const cmg = akhir?.stage === 2 && s1 ? s1.opsi.filter((o) => akhir.pilihan.includes(o.kode)) : [];
  const selisih = hasil ? hasil.tarif - klaim.tarifRsBruto : 0;
  const nTakTerpetakan = klaim.tarifRs.tidakTerpetakan.length;

  const peringatan: string[] = [];
  if (!klaim.tarifRs.invoiceFinal) peringatan.push("Invoice episode masih Draft — tarif RS bisa berubah sebelum klaim dikirim.");
  if (nTakTerpetakan > 0) peringatan.push(`${angka(nTakTerpetakan)} baris invoice belum terpetakan ke 18 kategori tarif RS.`);

  const final = async () => {
    if (proses) return;
    setProses(true);
    setGalat(null);
    try {
      onBerhasil(await finalInacbg(klaim.id, { expectedVersion: klaim.version }));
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
        <DialogTitle className="text-sm">Final INA-CBG {klaim.pasien.nama}?</DialogTitle>
        <DialogDescription className="text-xs">
          Koding &amp; grouping INA-CBG dikunci. Tarif INA-CBG di bawah menjadi dasar pembayaran klaim JKN. Bisa dibuka lagi
          lewat re-edit INA-CBG sebelum klaim final.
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
            <dt className="text-muted-foreground">Tarif</dt>
            <dd className="tabular-nums">{klaim.jenisRawat === "RI" ? `Kelas hak ${klaim.kelasHak}` : "Rawat jalan"}</dd>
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
                <dt className="text-muted-foreground">Special CMG</dt>
                <dd className="tabular-nums">{cmg.length ? cmg.map((o) => `${o.kode} (+${rp(o.tarif)})`).join(", ") : "Ditolak semua"}</dd>
              </>
            )}
            <dt className="text-muted-foreground">Tarif RS</dt>
            <dd className="tabular-nums">
              {rp(klaim.tarifRsBruto)}{" "}
              <span className={cn("font-medium", selisih >= 0 ? "text-emerald-800" : "text-rose-800")}>
                ({selisih >= 0 ? "surplus" : "defisit"} {rp(Math.abs(selisih))})
              </span>
            </dd>
          </dl>
        </div>
      )}

      {peringatan.length > 0 && (
        <div className="flex gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5 text-amber-950">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
          <div className="flex flex-col gap-1 text-[11px]">
            <p className="text-xs font-semibold">Belum memblokir final INA-CBG — memblokir pengiriman klaim</p>
            <ul className="flex list-disc flex-col gap-0.5 pl-4 tabular-nums">
              {peringatan.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {galat && <GalatSederhana judul="Final INA-CBG gagal" pesan={galat} />}
      {modeContoh && <p className="text-[11px] text-muted-foreground">Mode data contoh: final INA-CBG hanya di browser ini.</p>}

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
          {proses ? "Memfinalkan…" : "Final INA-CBG"}
        </Button>
      </DialogFooter>
    </>
  );
}

export default function FinalInacbgDialog({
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
