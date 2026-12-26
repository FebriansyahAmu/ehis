"use client";

// Dialog instruksi terapi baru. Dokter → pemberi instruksi = akun login. Selain dokter → wajib tandai
// instruksi lisan/telepon (TBAK) + nama dokter (PMK 26/2019). Validasi = skema Zod yang sama dengan
// server; galat → fokus ke isian pertama. Ctrl/⌘+Enter menyimpan.

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import type { DaftarDokter } from "@/components/shared/dokter/useDokterKunjungan";
import type { DokterKunjunganDTO } from "@/lib/api/dokterKunjungan/dokterKunjungan";
import { BATAS, type JenisTerapi, type SumberInstruksi } from "@/lib/terapi/katalogTerapi";
import { parseInstruksi, type GalatIsian } from "@/lib/schemas/terapi/terapi";
import type { BuatTerapiInput } from "@/lib/api/terapi/terapi";
import { AWAL, IsianCairan, IsianOksigen, IsianTransfusi, bangunInstruksi, type Form } from "./IsianInstruksi";
import { Chip, GrupChip, Isian, JENIS_UI, SENTUH, fokusGalat } from "./terapiUi";

const tanpa = (g: GalatIsian, k: string): GalatIsian => {
  const s = { ...g };
  delete s[k];
  return s;
};

const KET: Record<JenisTerapi, string> = {
  Cairan: "Jenis, volume, dan kecepatan cairan beserta tujuannya. Perawat mencatat pemasangan, penggantian kolf, dan penilaian lokasi.",
  Oksigen: "Oksigen diresepkan sebagai rentang target SpO2 (BTS 2017). Alat & aliran awal bisa dititrasi perawat sesuai target.",
  Transfusi: "Komponen & jumlah kantong. Tiap kantong dicek dua petugas di samping pasien, TTV pra, 15 menit, dan akhir dicatat.",
};

export function InstruksiDialog({
  jenis, isDokter, daftarDokter, namaLogin, busy, galatServer, onClose, onSubmit,
}: {
  jenis: JenisTerapi;
  isDokter: boolean;
  daftarDokter: DaftarDokter;
  namaLogin: string;
  busy: boolean;
  galatServer: string | null;
  onClose: () => void;
  onSubmit: (i: BuatTerapiInput) => void;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [f, setF] = useState<Form>(() => ({ ...AWAL[jenis] }));
  const [indikasi, setIndikasi] = useState("");
  const [waktu, setWaktu] = useState("");
  const [sumber, setSumber] = useState<SumberInstruksi>(isDokter ? "Langsung" : "Lisan");
  const [dokter, setDokter] = useState<DokterKunjunganDTO | null>(null);
  const [galat, setGalat] = useState<GalatIsian>({});
  const ui = JENIS_UI[jenis];

  const set = (k: string, v: string) => {
    setF((p) => ({ ...p, [k]: v }));
    if (galat[k]) setGalat((g) => tanpa(g, k));
  };

  const simpan = () => {
    const g: GalatIsian = {};
    const r = parseInstruksi(jenis, bangunInstruksi(jenis, f));
    if (!r.ok) Object.assign(g, r.galat);
    if (indikasi.trim().length === 0) g.indikasi = "Indikasi wajib diisi";
    if (sumber !== "Langsung" && !dokter) g.dokterInstruksiId = "Pilih dokter pemberi instruksi";
    setGalat(g);
    if (Object.keys(g).length > 0 || !r.ok) return fokusGalat(root.current);
    onSubmit({
      jenis,
      instruksi: r.data,
      indikasi: indikasi.trim(),
      sumber,
      dokterInstruksiId: sumber === "Langsung" ? undefined : dokter?.pegawaiId,
      waktu: waktu || undefined,
    } as BuatTerapiInput);
  };

  const onKey = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (!busy) simpan(); }
  };

  const props = { id, f, set, galat };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto overscroll-contain sm:max-w-2xl" onKeyDown={onKey}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className={`grid size-7 place-items-center rounded-md ring-1 ring-inset ${ui.latar}`}>
              <ui.Icon className={`size-4 ${ui.ikon}`} aria-hidden="true" />
            </span>
            Instruksi {ui.label.toLowerCase()}
          </DialogTitle>
          <DialogDescription>{KET[jenis]}</DialogDescription>
        </DialogHeader>

        <div ref={root} className="@container flex flex-col gap-5">
          <section aria-labelledby={`${id}-h-isi`} className="flex flex-col gap-4">
            <h2 id={`${id}-h-isi`} className="sr-only">Isi instruksi</h2>
            {jenis === "Cairan" && <IsianCairan {...props} />}
            {jenis === "Oksigen" && <IsianOksigen {...props} />}
            {jenis === "Transfusi" && <IsianTransfusi {...props} />}
          </section>

          <section aria-labelledby={`${id}-h-umum`} className="flex flex-col gap-4 border-t border-slate-200 pt-4">
            <h2 id={`${id}-h-umum`} className="text-xs font-semibold tracking-wide text-slate-500">Indikasi & pemberi instruksi</h2>
            <Isian id={`${id}-indikasi`} label="Indikasi" wajib galat={galat.indikasi}>
              {(a) => (
                <Textarea {...a} rows={2} maxLength={BATAS.indikasi} value={indikasi}
                  onChange={(e) => { setIndikasi(e.target.value); if (galat.indikasi) setGalat((g) => tanpa(g, "indikasi")); }}
                  className="text-sm" />
              )}
            </Isian>
            <div className="grid gap-4 @lg:grid-cols-2">
              <Isian id={`${id}-waktu`} label="Jam instruksi" petunjuk="Kosongkan = jam saat disimpan">
                {() => <DateTimePicker id={`${id}-waktu`} value={waktu} onChange={setWaktu} />}
              </Isian>
              {isDokter ? (
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-slate-700">Pemberi instruksi</span>
                  <p className="flex h-8 items-center rounded-md bg-slate-50 px-2.5 text-sm text-slate-800 ring-1 ring-inset ring-slate-200">{namaLogin}</p>
                  <p className="text-[11px] text-slate-500">Dari akun login</p>
                </div>
              ) : (
                <GrupChip legend="Sumber instruksi" wajib galat={galat.sumber}>
                  <RadioGroup value={sumber} onValueChange={(v) => setSumber(v as SumberInstruksi)} className="flex flex-wrap gap-1.5">
                    <Chip value="Lisan">Lisan</Chip>
                    <Chip value="Telepon">Telepon</Chip>
                  </RadioGroup>
                </GrupChip>
              )}
            </div>
            {!isDokter && (
              <>
                <Isian id={`${id}-dokter`} label="Dokter pemberi instruksi" wajib galat={galat.dokterInstruksiId}>
                  {(a) => (
                    <PilihDokter id={a.id} daftar={daftarDokter} pegawaiId={dokter?.pegawaiId ?? ""} nama={dokter?.nama ?? ""}
                      salah={a["aria-invalid"]} describedBy={a["aria-describedby"]}
                      onPilih={(d) => { setDokter(d); setGalat((g) => tanpa(g, "dokterInstruksiId")); }} />
                  )}
                </Isian>
                <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-900 ring-1 ring-inset ring-amber-200">
                  <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  Tulis – baca ulang – konfirmasi (TBAK) instruksi kepada dokter. Dokter menandatangani di CPPT dalam 1×24 jam.
                </p>
              </>
            )}
          </section>

          {galatServer && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800 ring-1 ring-inset ring-red-200">{galatServer}</p>}
        </div>

        <DialogFooter className="items-center gap-2 sm:justify-between">
          <span className="hidden text-[11px] text-slate-400 sm:inline">Ctrl/⌘ + Enter untuk menyimpan</span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="xs" className={SENTUH} disabled={busy} onClick={onClose}>Batal</Button>
            <Button type="button" size="xs" className={`${SENTUH} bg-teal-700 text-white hover:bg-teal-800`} disabled={busy} onClick={simpan}>
              {busy ? "Menyimpan…" : "Simpan instruksi"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
