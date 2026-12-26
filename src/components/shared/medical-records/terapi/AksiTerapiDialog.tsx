"use client";

// Dialog akhiri terapi (Selesai / Dihentikan) dan hapus (instruksi tanpa catatan · catatan terakhir).
// Dihentikan & hapus wajib beralasan. Selain dokter: penghentian = instruksi lisan/telepon ber-nama dokter.

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import type { DaftarDokter } from "@/components/shared/dokter/useDokterKunjungan";
import type { DokterKunjunganDTO } from "@/lib/api/dokterKunjungan/dokterKunjungan";
import { BATAS, type SumberInstruksi } from "@/lib/terapi/katalogTerapi";
import type { AkhiriTerapiInput, TerapiDTO } from "@/lib/api/terapi/terapi";
import { Chip, GrupChip, Isian, SENTUH, ringkasInstruksi } from "./terapiUi";

export function AkhiriDialog({
  t, isDokter, daftarDokter, busy, galatServer, onClose, onSubmit,
}: {
  t: TerapiDTO;
  isDokter: boolean;
  daftarDokter: DaftarDokter;
  busy: boolean;
  galatServer: string | null;
  onClose: () => void;
  onSubmit: (i: AkhiriTerapiInput) => void;
}) {
  const id = useId();
  const [status, setStatus] = useState<"Selesai" | "Dihentikan">("Selesai");
  const [alasan, setAlasan] = useState("");
  const [sumber, setSumber] = useState<SumberInstruksi>("Lisan");
  const [dokter, setDokter] = useState<DokterKunjunganDTO | null>(null);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const henti = status === "Dihentikan";

  const simpan = () => {
    const g: Record<string, string> = {};
    if (henti && alasan.trim().length < BATAS.alasanMin) g.alasan = `Alasan minimal ${BATAS.alasanMin} karakter`;
    if (henti && !isDokter && !dokter) g.dokter = "Pilih dokter pemberi instruksi";
    setGalat(g);
    if (Object.keys(g).length) {
      requestAnimationFrame(() => document.getElementById(g.alasan ? `${id}-alasan` : `${id}-dokter`)?.focus());
      return;
    }
    onSubmit({
      status,
      alasan: alasan.trim() || undefined,
      sumber: henti ? (isDokter ? "Langsung" : sumber) : undefined,
      dokterInstruksiId: henti && !isDokter ? dokter?.pegawaiId : undefined,
      expectedVersion: t.version,
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Akhiri terapi</DialogTitle>
          <DialogDescription>{ringkasInstruksi(t).judul}. Catatan yang sudah ada tetap tersimpan.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <GrupChip legend="Status akhir" wajib>
            <RadioGroup value={status} onValueChange={(v) => setStatus(v as typeof status)} className="flex flex-wrap gap-1.5">
              <Chip value="Selesai">Selesai sesuai program</Chip>
              <Chip value="Dihentikan">Dihentikan</Chip>
            </RadioGroup>
          </GrupChip>
          <Isian id={`${id}-alasan`} label={henti ? "Alasan dihentikan" : "Keterangan"} wajib={henti} galat={galat.alasan}>
            {(a) => <Textarea {...a} rows={2} maxLength={BATAS.alasan} value={alasan} onChange={(e) => setAlasan(e.target.value)} className="text-sm" />}
          </Isian>
          {henti && !isDokter && (
            <>
              <GrupChip legend="Sumber instruksi penghentian" wajib>
                <RadioGroup value={sumber} onValueChange={(v) => setSumber(v as SumberInstruksi)} className="flex flex-wrap gap-1.5">
                  <Chip value="Lisan">Lisan</Chip>
                  <Chip value="Telepon">Telepon</Chip>
                </RadioGroup>
              </GrupChip>
              <Isian id={`${id}-dokter`} label="Dokter pemberi instruksi" wajib galat={galat.dokter}>
                {(a) => (
                  <PilihDokter id={a.id} daftar={daftarDokter} pegawaiId={dokter?.pegawaiId ?? ""} nama={dokter?.nama ?? ""}
                    salah={a["aria-invalid"]} describedBy={a["aria-describedby"]} onPilih={setDokter} />
                )}
              </Isian>
            </>
          )}
          {galatServer && <p role="alert" className="text-xs font-medium text-red-700">{galatServer}</p>}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" size="xs" className={SENTUH} disabled={busy} onClick={onClose} autoFocus>Batal</Button>
          <Button type="button" size="xs" disabled={busy} onClick={simpan}
            className={`${SENTUH} text-white ${henti ? "bg-red-700 hover:bg-red-800" : "bg-teal-700 hover:bg-teal-800"}`}>
            {henti ? "Hentikan terapi" : "Tandai selesai"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function HapusDialog({
  judul, keterangan, busy, galatServer, onClose, onHapus,
}: {
  judul: string;
  keterangan: string;
  busy: boolean;
  galatServer: string | null;
  onClose: () => void;
  onHapus: (alasan: string) => void;
}) {
  const id = useId();
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const hapus = () => {
    if (alasan.trim().length < BATAS.alasanMin) {
      setGalat(`Alasan minimal ${BATAS.alasanMin} karakter`);
      requestAnimationFrame(() => document.getElementById(`${id}-alasan`)?.focus());
      return;
    }
    onHapus(alasan.trim());
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{judul}</DialogTitle>
          <DialogDescription>{keterangan} Disimpan sebagai terhapus — jejak tetap ada.</DialogDescription>
        </DialogHeader>
        <Isian id={`${id}-alasan`} label="Alasan" wajib galat={galat ?? undefined}>
          {(a) => <Textarea {...a} rows={2} maxLength={BATAS.alasan} value={alasan} onChange={(e) => { setAlasan(e.target.value); setGalat(null); }} className="text-sm" />}
        </Isian>
        {galatServer && <p role="alert" className="text-xs font-medium text-red-700">{galatServer}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" size="xs" className={SENTUH} disabled={busy} onClick={onClose} autoFocus>Batal</Button>
          <Button type="button" variant="destructive" size="xs" className={SENTUH} disabled={busy} onClick={hapus}>Hapus</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
