"use client";

// Dialog catatan pelaksanaan terapi (pasang/mulai · observasi · ubah/titrasi · reaksi · lepas).
// Validasi = parseDataCatatan (skema yang sama dengan server). Galat → fokus isian pertama.

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { BATAS, type JenisCatatan } from "@/lib/terapi/katalogTerapi";
import { parseDataCatatan, type GalatIsian } from "@/lib/schemas/terapi/terapi";
import type { CatatTerapiInput, TerapiDTO } from "@/lib/api/terapi/terapi";
import { IsianCatatan, awalCatatan, bangunData } from "./IsianCatatan";
import type { Form } from "./IsianInstruksi";
import { AKSI_LABEL, Isian, JENIS_UI, SENTUH, fokusGalat, ringkasInstruksi, sekarangInput } from "./terapiUi";

export function CatatDialog({
  t, jenis, busy, galatServer, onClose, onSubmit,
}: {
  t: TerapiDTO;
  jenis: JenisCatatan;
  busy: boolean;
  galatServer: string | null;
  onClose: () => void;
  onSubmit: (i: CatatTerapiInput) => void;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [f, setF] = useState<Form>(() => awalCatatan(t, jenis));
  const [waktu, setWaktu] = useState(sekarangInput);
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<GalatIsian>({});
  const ui = JENIS_UI[t.jenis];
  const reaksi = jenis === "Reaksi";

  const set = (k: string, v: string) => {
    setF((p) => ({ ...p, [k]: v }));
    setGalat((g) => {
      if (!g[k]) return g;
      const s = { ...g };
      delete s[k];
      return s;
    });
  };

  const simpan = () => {
    const r = parseDataCatatan(t.jenis, jenis, bangunData(t.jenis, jenis, f));
    const g: GalatIsian = r.ok ? {} : { ...r.galat };
    if (!waktu) g.waktu = "Jam wajib diisi";
    setGalat(g);
    if (!r.ok || Object.keys(g).length > 0) return fokusGalat(root.current);
    onSubmit({ jenis, waktu, data: r.data, catatan: catatan.trim() || undefined, expectedVersion: t.version });
  };

  const onKey = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (!busy) simpan(); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto overscroll-contain sm:max-w-xl" onKeyDown={onKey}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className={`grid size-7 place-items-center rounded-md ring-1 ring-inset ${ui.latar}`}>
              <ui.Icon className={`size-4 ${ui.ikon}`} aria-hidden="true" />
            </span>
            {AKSI_LABEL[t.jenis][jenis]}
          </DialogTitle>
          <DialogDescription>{ringkasInstruksi(t).judul}</DialogDescription>
        </DialogHeader>

        <div ref={root} className="@container flex flex-col gap-4">
          <IsianCatatan id={id} t={t} jenis={jenis} f={f} set={set} galat={galat} />
          <div className="grid gap-3 border-t border-slate-200 pt-4 @md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
            <Isian id={`${id}-waktu`} label="Jam" wajib galat={galat.waktu}>
              {() => <DateTimePicker id={`${id}-waktu`} value={waktu} onChange={setWaktu} />}
            </Isian>
            <Isian id={`${id}-cat`} label="Catatan">
              {(a) => <Textarea {...a} rows={1} maxLength={BATAS.catatan} value={catatan} onChange={(e) => setCatatan(e.target.value)} className="min-h-8 text-sm" />}
            </Isian>
          </div>
          {galatServer && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800 ring-1 ring-inset ring-red-200">{galatServer}</p>}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" size="xs" className={SENTUH} disabled={busy} onClick={onClose}>Batal</Button>
          <Button
            type="button" size="xs" disabled={busy} onClick={simpan}
            className={`${SENTUH} ${reaksi ? "bg-red-700 hover:bg-red-800" : "bg-teal-700 hover:bg-teal-800"} text-white`}
          >
            {busy ? "Menyimpan…" : reaksi ? "Catat reaksi & hentikan" : "Simpan catatan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
