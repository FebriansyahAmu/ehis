"use client";

// Dialog tambah pos antrean: nama, jumlah loket awal, dan poli yang langsung dilayani.

import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputAngka, MEDAN_INPUT } from "@/components/inventory/barang/InputAngka";
import type { KelompokPasien } from "@/lib/antrean/loketAntrean";
import { POLI_ONSITE } from "@/lib/antrean/onsiteMock";
import { addPos, namaPosTerpakai } from "@/lib/antrean/posStore";
import { toast } from "@/lib/ui/toastStore";
import { TOMBOL_UTAMA } from "../shared/antreanUi";
import { PilihKelompok } from "./PilihKelompok";

const MAKS_LOKET = 20;

export function PosBaruDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const id = useId();
  const refNama = useRef<HTMLInputElement>(null);
  const refLoket = useRef<HTMLInputElement>(null);
  const [nama, setNama] = useState("");
  const [loket, setLoket] = useState("1");
  const [semuaPoli, setSemuaPoli] = useState(true);
  const [kelompok, setKelompok] = useState<KelompokPasien[]>(["BPJS", "Umum"]);
  const [dikirim, setDikirim] = useState(false);

  const n = Number(loket || "0");
  const galatNama = nama.trim() === "" ? "Isi nama pos" : namaPosTerpakai(nama) ? "Nama ini sudah dipakai pos lain" : null;
  const galatLoket = n < 1 ? "Minimal 1 loket" : n > MAKS_LOKET ? `Maksimal ${MAKS_LOKET} loket` : null;

  function simpan() {
    setDikirim(true);
    if (galatNama) return refNama.current?.focus();
    if (galatLoket) return refLoket.current?.focus();
    addPos(nama.trim(), { loket: n, poli: semuaPoli ? POLI_ONSITE.map((p) => p.kode) : [], pasienBaru: kelompok });
    toast.success(`${nama.trim()} ditambahkan`, `${n} loket siap dibuka dari Antrean list.`);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-accent="emerald" className="rounded-xl border-0 p-5 sm:max-w-sm">
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            simpan();
          }}
        >
          <DialogHeader className="gap-1.5 pr-6 text-left">
            <DialogTitle className="text-sm font-semibold">Tambah pos antrean</DialogTitle>
            <DialogDescription className="text-xs/relaxed">Pos berisi satu atau beberapa loket. Tiap loket otomatis mendapat huruf nomor struk sendiri.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-nama`} className="text-xs">
              Nama pos
            </Label>
            <Input
              ref={refNama}
              id={`${id}-nama`}
              value={nama}
              maxLength={40}
              autoComplete="off"
              placeholder="Pendaftaran Eksekutif"
              onChange={(e) => setNama(e.target.value)}
              aria-invalid={dikirim && galatNama ? true : undefined}
              aria-describedby={dikirim && galatNama ? `${id}-nama-galat` : undefined}
              className={MEDAN_INPUT}
            />
            {dikirim && galatNama && (
              <p id={`${id}-nama-galat`} role="alert" className="text-xs text-rose-700">
                {galatNama}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-loket`} className="text-xs">
              Jumlah loket
            </Label>
            <InputAngka
              ref={refLoket}
              id={`${id}-loket`}
              label="jumlah loket"
              value={loket}
              min={1}
              onChange={setLoket}
              aria-invalid={dikirim && galatLoket ? true : undefined}
              aria-describedby={dikirim && galatLoket ? `${id}-loket-galat` : undefined}
              className="max-w-16 text-center"
            />
            {dikirim && galatLoket && (
              <p id={`${id}-loket-galat`} role="alert" className="text-xs text-rose-700">
                {galatLoket}
              </p>
            )}
          </div>
          <PilihKelompok nilai={kelompok} onGanti={(k) => setKelompok((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]))} />
          <Label htmlFor={`${id}-poli`} className="items-start gap-2 text-xs font-normal">
            <Checkbox id={`${id}-poli`} checked={semuaPoli} onCheckedChange={(v) => setSemuaPoli(v === true)} />
            <span className="leading-4">Layani semua poli ({POLI_ONSITE.length}). Bisa diubah di tab Pemetaan poli.</span>
          </Label>
          <DialogFooter className="flex-row justify-end">
            <Button type="button" variant="ghost" size="xs" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" size="xs" className={TOMBOL_UTAMA}>
              Tambah pos
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
