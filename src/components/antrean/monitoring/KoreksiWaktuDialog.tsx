"use client";

// Koreksi waktu satu task: jam DIKETIK (JJ.MM.DD) + pintasan ±1/±5 menit, rentang yang boleh
// ditampilkan sebelum mengisi. Galat muncul sesudah isian ditinggalkan atau saat menyimpan.
// Waktu yang berubah harus dikirim ulang karena BPJS masih memegang waktu lama.

import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MEDAN_INPUT } from "@/components/inventory/barang/InputAngka";
import { batasWaktu, parseJam, periksaWaktu, type HasilWaktu } from "@/lib/antrean/monitorTask";
import { namaAntrean } from "@/lib/antrean/tampil";
import { TASK_LABEL, type AntreanRecord, type TaskLog } from "@/lib/antrean/types";
import { cn } from "@/lib/ui/utils";
import { SENTUH, TOMBOL_UTAMA } from "../shared/antreanUi";
import { fmtJamDetik } from "./monitoringShared";

const GESER = [-5, -1, 1, 5];

function periksaJam(rec: AntreanRecord, task: TaskLog, teks: string): HasilWaktu {
  const ms = parseJam(teks, task.waktu);
  if (ms === null) return { ok: false, error: "Tulis jam seperti 08.05 atau 08.05.30" };
  return periksaWaktu(rec, task.taskid, ms, Date.now());
}

export function KoreksiWaktuDialog({ rec, task, open, onOpenChange, onSimpan }: {
  rec: AntreanRecord;
  task: TaskLog;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Mengembalikan pesan galat, atau null bila tersimpan. */
  onSimpan: (waktu: number, kirim: boolean) => string | null;
}) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [teks, setTeks] = useState(() => fmtJamDetik(task.waktu));
  const [galat, setGalat] = useState<string | null>(null);

  const { min, max } = batasWaktu(rec, task.taskid);
  const rentang = [min && `paling awal ${fmtJamDetik(min.waktu)} (task ${min.taskid})`, max ? `paling akhir ${fmtJamDetik(max.waktu)} (task ${max.taskid})` : "paling akhir sekarang"]
    .filter(Boolean)
    .join(", ");

  const periksa = (v: string) => periksaJam(rec, task, v);

  function geser(menit: number) {
    const v = fmtJamDetik((parseJam(teks, task.waktu) ?? task.waktu) + menit * 60_000);
    const hasil = periksa(v);
    setTeks(v);
    setGalat(hasil.ok ? null : hasil.error);
  }

  function simpan(kirim: boolean) {
    const hasil = periksa(teks);
    const pesan = !hasil.ok
      ? hasil.error
      : Math.floor(hasil.waktu / 1000) === Math.floor(task.waktu / 1000)
        ? "Waktu belum diubah"
        : onSimpan(hasil.waktu, kirim);
    setGalat(pesan);
    if (pesan) ref.current?.focus();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-accent="emerald" className="rounded-xl border-0 p-5 sm:max-w-sm">
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            simpan(true);
          }}
        >
          <DialogHeader className="gap-1.5 pr-6 text-left">
            <DialogTitle className="text-sm/snug font-semibold">Koreksi waktu task {task.taskid}</DialogTitle>
            <DialogDescription className="text-xs/relaxed">
              {TASK_LABEL[task.taskid]}, antrean {rec.nomorAntrean} ({namaAntrean(rec)}). Tercatat {fmtJamDetik(task.waktu)}.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-jam`} className="text-xs">
              Jam sebenarnya
            </Label>
            <div className="flex flex-wrap items-center gap-1.5">
              <Input
                ref={ref}
                id={`${id}-jam`}
                value={teks}
                autoComplete="off"
                aria-invalid={galat ? true : undefined}
                aria-describedby={cn(`${id}-rentang`, galat && `${id}-galat`)}
                onChange={(e) => {
                  setTeks(e.target.value);
                  // Galat yang sudah tampil diperbarui saat diketik; galat baru menunggu isian ditinggalkan.
                  if (galat) {
                    const h = periksa(e.target.value);
                    setGalat(h.ok ? null : h.error);
                  }
                }}
                onBlur={() => {
                  const h = periksa(teks);
                  setGalat(h.ok ? null : h.error);
                }}
                className={cn(MEDAN_INPUT, "w-28 text-center font-semibold tabular-nums")}
              />
              {GESER.map((m) => (
                <Button key={m} type="button" variant="secondary" size="xs" className={cn(SENTUH, "tabular-nums")} onClick={() => geser(m)}>
                  <span aria-hidden="true">
                    {m > 0 ? "+" : "−"}
                    {Math.abs(m)} mnt
                  </span>
                  <span className="sr-only">
                    {m > 0 ? "Tambah" : "Kurangi"} {Math.abs(m)} menit
                  </span>
                </Button>
              ))}
            </div>
            {/* Tinggi baris galat disediakan sejak awal: tombol Simpan tidak bergeser saat isian ditinggalkan. */}
            <p id={`${id}-galat`} role="alert" className="min-h-4 text-xs/4 text-rose-700">
              {galat}
            </p>
            <p id={`${id}-rentang`} className="text-[11px]/relaxed text-muted-foreground tabular-nums">
              Boleh diisi {rentang}.
            </p>
          </div>
          <DialogFooter className="flex-row flex-wrap justify-end gap-1.5">
            <Button type="button" variant="ghost" size="xs" onClick={() => simpan(false)}>
              Simpan, kirim nanti
            </Button>
            <Button type="submit" size="xs" className={TOMBOL_UTAMA}>
              Simpan dan kirim ulang
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
