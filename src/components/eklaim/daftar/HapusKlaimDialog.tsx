"use client";

// Hapus klaim yang belum diproses (EKL-FR-E6 · C-A18). Hanya klaim tahap Draft yang belum di-grouping;
// klaim ikut terhapus di E-Klaim beserta koding iDRG-nya, dan kunjungannya kembali ke tab Belum diklaim.
// • Tindakan merusak → fokus awal di "Batal" (aksi aman), tombol hapus merah di kanan.
// • Alasan wajib (pilihan umum atau tulis sendiri) — tersimpan di jejak audit.
// Komponen shadcn: Dialog · RadioGroup · Textarea · Button · Spinner.

import { useId, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { hapusKlaim } from "@/lib/api/eklaim/klaim";
import type { KlaimListItemDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { GalatSederhana, pesanGalat } from "../shared/klaimUi";

const ALASAN = [
  { v: "salah_sep", label: "Salah SEP atau SEP dibatalkan" },
  { v: "ganti_penjamin", label: "Kunjungan tidak diklaim ke JKN (penjamin berubah)" },
  { v: "ganda", label: "Klaim ganda untuk episode yang sama" },
  { v: "lain", label: "Alasan lain" },
] as const;
type KodeAlasan = (typeof ALASAN)[number]["v"];

function IsiHapus({
  klaim,
  modeContoh,
  proses,
  setProses,
  onTutup,
  onBerhasil,
}: {
  klaim: KlaimListItemDTO;
  modeContoh: boolean;
  proses: boolean;
  setProses: (b: boolean) => void;
  onTutup: () => void;
  onBerhasil: () => void;
}) {
  const id = useId();
  const lainRef = useRef<HTMLTextAreaElement>(null);
  const [alasan, setAlasan] = useState<KodeAlasan | null>(null);
  const [lain, setLain] = useState("");
  const [salah, setSalah] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  const hapus = async () => {
    if (proses) return;
    if (!alasan) {
      setSalah("Pilih alasan menghapus klaim.");
      document.getElementById(`${id}-alasan-0`)?.focus();
      return;
    }
    if (alasan === "lain" && !lain.trim()) {
      setSalah("Tulis alasan menghapus klaim.");
      lainRef.current?.focus();
      return;
    }
    const teks = alasan === "lain" ? lain.trim() : (ALASAN.find((a) => a.v === alasan)?.label ?? "");
    setProses(true);
    setGalat(null);
    try {
      await hapusKlaim(klaim.id, { alasan: teks, expectedVersion: klaim.version });
      onBerhasil();
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  };

  return (
    <>
      <DialogHeader className="gap-1.5">
        <span aria-hidden="true" className="mb-1 flex size-8 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
          <Trash2 className="size-4" />
        </span>
        <DialogTitle className="text-sm">Hapus klaim {klaim.pasien.nama}?</DialogTitle>
        <DialogDescription className="text-xs tabular-nums">
          Klaim SEP {klaim.noSep} dihapus dari E-Klaim beserta koding iDRG yang sudah disimpan. Kunjungannya kembali ke
          tab Belum diklaim dan bisa dibuat ulang.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-2">
        <p id={`${id}-legend`} className="text-xs font-medium">
          Alasan menghapus <span className="font-normal text-muted-foreground">(wajib, tercatat di jejak audit)</span>
        </p>
        <RadioGroup
          aria-describedby={salah ? `${id}-salah` : undefined}
          value={alasan ?? ""}
          onValueChange={(v) => {
            setAlasan(v as KodeAlasan);
            setSalah(null);
          }}
          aria-labelledby={`${id}-legend`}
          aria-invalid={salah !== null && !alasan ? true : undefined}
          disabled={proses}
          className="gap-1"
        >
          {ALASAN.map((a, i) => (
            <label
              key={a.v}
              htmlFor={`${id}-alasan-${i}`}
              className={cn(
                "flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-2 text-xs hover:bg-slate-50",
                alasan === a.v && "bg-rose-50/50",
              )}
            >
              <RadioGroupItem id={`${id}-alasan-${i}`} value={a.v} className="size-3.5 border-slate-300 text-rose-700 [&_svg]:fill-rose-700" />
              {a.label}
            </label>
          ))}
        </RadioGroup>
        {alasan === "lain" && (
          <Textarea
            ref={lainRef}
            aria-label="Tulis alasan lain"
            value={lain}
            onChange={(e) => {
              setLain(e.target.value);
              if (e.target.value.trim()) setSalah(null);
            }}
            disabled={proses}
            rows={2}
            maxLength={300}
            aria-invalid={salah !== null && !lain.trim() ? true : undefined}
            placeholder="Mis. kunjungan digabung ke episode rawat inap lain"
            className="min-h-14 text-xs md:text-xs"
          />
        )}
        {salah && (
          <p id={`${id}-salah`} className="text-[11px] text-rose-800">
            {salah}
          </p>
        )}
      </div>

      {galat && <GalatSederhana judul="Klaim gagal dihapus" pesan={galat} />}

      {modeContoh && <p className="text-[11px] text-muted-foreground">Mode data contoh: klaim hanya dihapus dari data contoh browser ini.</p>}

      <DialogFooter>
        <Button type="button" variant="outline" size="sm" autoFocus onClick={onTutup} aria-disabled={proses} className="aria-disabled:opacity-50">
          Batal
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={() => void hapus()}
          aria-disabled={proses}
          className="bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-600/40 aria-disabled:cursor-wait"
        >
          {proses ? <Spinner className="size-3.5" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
          {proses ? "Menghapus…" : "Hapus klaim"}
        </Button>
      </DialogFooter>
    </>
  );
}

export default function HapusKlaimDialog({
  klaim,
  modeContoh,
  onTutup,
  onBerhasil,
}: {
  klaim: KlaimListItemDTO | null;
  modeContoh: boolean;
  onTutup: () => void;
  onBerhasil: (k: KlaimListItemDTO) => void;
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
          <IsiHapus
            key={`${klaim.id}|${klaim.version}`}
            klaim={klaim}
            modeContoh={modeContoh}
            proses={proses}
            setProses={setProses}
            onTutup={() => !proses && onTutup()}
            onBerhasil={() => onBerhasil(klaim)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
