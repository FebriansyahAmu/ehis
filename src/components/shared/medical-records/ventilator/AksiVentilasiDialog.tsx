"use client";

// Dialog koreksi & hapus catatan ventilator — keduanya wajib beralasan (jejak medikolegal; koreksi jam ikut
// mengubah jam ventilator klaim E-Klaim). Koreksi membawa versi catatan (409 bila diubah pihak lain).

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { toLocalInputValue } from "@/lib/time/localTime";
import { CARA_SELESAI, JALAN_NAPAS_PER_JENIS, JENIS_VENTILASI, type CaraSelesai, type JalanNapas, type JenisVentilasi } from "@/lib/schemas/ventilasi/ventilasi";
import type { KoreksiVentilasiInput, VentilasiDTO } from "@/lib/api/ventilasi/ventilasi";
import { CARA_SELESAI_LABEL, Chip, JALAN_NAPAS_LABEL, JENIS_INFO, SENTUH, fmtWaktu } from "./ventilatorUi";

const MIN_ALASAN = 5;

function IsianAlasan({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-slate-700">
        Alasan <span className="font-normal text-slate-500">(wajib, min. {MIN_ALASAN} karakter)</span>
      </label>
      <Textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} maxLength={500} rows={2} className="text-sm" />
    </div>
  );
}

export function KoreksiDialog({ v, busy, galatServer, onClose, onSave }: {
  v: VentilasiDTO;
  busy: boolean;
  galatServer: string | null;
  onClose: () => void;
  onSave: (i: KoreksiVentilasiInput) => void;
}) {
  const id = useId();
  const [jenis, setJenis] = useState<JenisVentilasi>(v.jenis);
  const [jalanNapas, setJalanNapas] = useState<JalanNapas>(v.jalanNapas);
  const [mulai, setMulai] = useState(toLocalInputValue(v.mulaiAt));
  const [sudahSelesai, setSudahSelesai] = useState(v.selesaiAt !== null);
  const [selesai, setSelesai] = useState(toLocalInputValue(v.selesaiAt));
  const [cara, setCara] = useState<CaraSelesai | "">(v.caraSelesai ?? "");
  const [catatan, setCatatan] = useState(v.catatan ?? "");
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);

  const gantiJenis = (j: JenisVentilasi) => {
    setJenis(j);
    if (!JALAN_NAPAS_PER_JENIS[j].includes(jalanNapas)) setJalanNapas(JALAN_NAPAS_PER_JENIS[j][0]);
  };

  const simpan = () => {
    if (!mulai) return setGalat("Jam mulai wajib diisi");
    if (sudahSelesai && (!selesai || !cara)) return setGalat("Jam selesai dan cara selesai wajib diisi");
    if (alasan.trim().length < MIN_ALASAN) return setGalat(`Alasan koreksi minimal ${MIN_ALASAN} karakter`);
    setGalat(null);
    onSave({
      expectedVersion: v.version,
      jenis,
      jalanNapas,
      mulai,
      selesai: sudahSelesai ? selesai : null,
      caraSelesai: sudahSelesai && cara ? cara : null,
      catatan: catatan.trim() || null,
      alasan: alasan.trim(),
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Koreksi catatan ventilator</DialogTitle>
          <DialogDescription>Mulai {fmtWaktu(v.mulaiAt)} · oleh {v.mulaiOleh}. Perubahan jam ikut mengubah jam ventilator klaim.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold text-slate-700">Jenis</legend>
            <RadioGroup value={jenis} onValueChange={(x) => gantiJenis(x as JenisVentilasi)} className="flex flex-wrap gap-1.5">
              {JENIS_VENTILASI.map((j) => <Chip key={j} value={j}>{JENIS_INFO[j].label}</Chip>)}
            </RadioGroup>
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold text-slate-700">Jalan napas</legend>
            <RadioGroup value={jalanNapas} onValueChange={(x) => setJalanNapas(x as JalanNapas)} className="flex flex-wrap gap-1.5">
              {JALAN_NAPAS_PER_JENIS[jenis].map((j) => <Chip key={j} value={j}>{JALAN_NAPAS_LABEL[j]}</Chip>)}
            </RadioGroup>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-mulai`} className="text-xs font-semibold text-slate-700">Jam mulai</label>
            <DateTimePicker id={`${id}-mulai`} value={mulai} onChange={setMulai} />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Switch checked={sudahSelesai} onCheckedChange={setSudahSelesai} />
            Sudah selesai
          </label>
          {sudahSelesai && (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${id}-selesai`} className="text-xs font-semibold text-slate-700">Jam selesai</label>
                <DateTimePicker id={`${id}-selesai`} value={selesai} onChange={setSelesai} />
              </div>
              <fieldset>
                <legend className="mb-1.5 text-xs font-semibold text-slate-700">Cara selesai</legend>
                <RadioGroup value={cara} onValueChange={(x) => setCara(x as CaraSelesai)} className="flex flex-wrap gap-1.5">
                  {CARA_SELESAI.map((c) => <Chip key={c} value={c}>{CARA_SELESAI_LABEL[c]}</Chip>)}
                </RadioGroup>
              </fieldset>
            </>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-catatan`} className="text-xs font-semibold text-slate-700">Catatan</label>
            <Textarea id={`${id}-catatan`} value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={1000} rows={2} className="text-sm" />
          </div>
          <IsianAlasan id={`${id}-alasan`} value={alasan} onChange={setAlasan} />
          {(galat ?? galatServer) && <p role="alert" className="text-xs font-medium text-rose-700">{galat ?? galatServer}</p>}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" size="xs" className={SENTUH} disabled={busy} onClick={onClose}>Batal</Button>
          <Button type="button" size="xs" className={`${SENTUH} bg-sky-700 text-white hover:bg-sky-800`} disabled={busy} onClick={simpan}>
            Simpan koreksi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function HapusDialog({ v, busy, galatServer, onClose, onHapus }: {
  v: VentilasiDTO;
  busy: boolean;
  galatServer: string | null;
  onClose: () => void;
  onHapus: (alasan: string) => void;
}) {
  const id = useId();
  const [alasan, setAlasan] = useState("");
  const cukup = alasan.trim().length >= MIN_ALASAN;

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Hapus catatan ventilator?</DialogTitle>
          <DialogDescription>
            {JENIS_INFO[v.jenis].label}, mulai {fmtWaktu(v.mulaiAt)}. Catatan disimpan sebagai terhapus (jejak tetap ada) dan tidak lagi
            dihitung jam ventilator klaim.
          </DialogDescription>
        </DialogHeader>
        <IsianAlasan id={`${id}-alasan`} value={alasan} onChange={setAlasan} />
        {galatServer && <p role="alert" className="text-xs font-medium text-rose-700">{galatServer}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" size="xs" className={SENTUH} disabled={busy} onClick={onClose}>Batal</Button>
          <Button type="button" variant="destructive" size="xs" className={SENTUH} disabled={busy || !cukup} onClick={() => onHapus(alasan.trim())}>
            Hapus catatan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
