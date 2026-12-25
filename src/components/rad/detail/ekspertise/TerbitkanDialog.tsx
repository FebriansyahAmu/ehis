"use client";

// Konfirmasi penerbitan laporan = tanda tangan elektronik + rilis ke dokter pengirim (tidak bisa diubah
// lagi). Ringkas: pemeriksaan, kesan, penanda tangan. Bila ada temuan kritis → pelaporan ke dokter
// pengirim dicatat di sini juga (cara, penerima, jam) — satu laporan untuk semua temuan.
// Komponen shadcn: Dialog · RadioGroup (chip) · Input · Button.

import { useId, useRef, useState, type FormEvent } from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { AlertTriangle, FileCheck2, MessageSquare, PhoneCall, Siren, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import type { CaraLapor, LaporKritis } from "../radDetail";

const CARA: { v: CaraLapor; ikon: typeof PhoneCall }[] = [
  { v: "Telepon", ikon: PhoneCall },
  { v: "Langsung", ikon: Users },
  { v: "WhatsApp", ikon: MessageSquare },
  { v: "SMS", ikon: MessageSquare },
];

export interface RingkasanTerbit {
  pasien: string;
  pemeriksaan: string;
  kesan: string;
  radiolog: string;
  kritis: string[];
  dokterPengirim: string;
  calonPenerima: string[];
  kontakPengirim: string | null;
  unit: string;
  pelapor: string;
}

export function TerbitkanDialog({ open, onOpenChange, data, sibuk, galat, onTerbit }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  data: RingkasanTerbit;
  sibuk: boolean;
  galat: string | null;
  onTerbit: (lapor: LaporKritis | null) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!sibuk) onOpenChange(v); }}>
      <DialogContent data-accent="teal" className="max-h-[90dvh] gap-0 overflow-hidden p-0 sm:max-w-lg">
        {open && <Isi data={data} sibuk={sibuk} galat={galat} onBatal={() => onOpenChange(false)} onTerbit={onTerbit} />}
      </DialogContent>
    </Dialog>
  );
}

function Isi({ data, sibuk, galat, onBatal, onTerbit }: {
  data: RingkasanTerbit; sibuk: boolean; galat: string | null; onBatal: () => void; onTerbit: (l: LaporKritis | null) => void;
}) {
  const uid = useId();
  const [cara, setCara] = useState<CaraLapor | "">("");
  const [penerima, setPenerima] = useState("");
  const [dicoba, setDicoba] = useState(false);
  const refCara = useRef<HTMLDivElement>(null);
  const refPenerima = useRef<HTMLInputElement>(null);
  const adaKritis = data.kritis.length > 0;
  const salahCara = dicoba && !cara;
  const salahPenerima = dicoba && !penerima.trim();

  function kirim(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    if (!adaKritis) { onTerbit(null); return; }
    setDicoba(true);
    if (!cara) { refCara.current?.querySelector<HTMLElement>("[role=radio]")?.focus(); return; }
    if (!penerima.trim()) { refPenerima.current?.focus(); return; }
    onTerbit({
      cara, penerima: penerima.trim(), pelapor: data.pelapor,
      jam: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    });
  }

  return (
    <form onSubmit={kirim} noValidate className="flex max-h-[90dvh] flex-col">
      <DialogHeader className="gap-1 border-b border-slate-100 px-5 pt-5 pb-3.5 text-left">
        <DialogTitle className="text-sm font-semibold">Tanda tangani dan rilis laporan?</DialogTitle>
        <DialogDescription className="text-xs">
          Laporan langsung terlihat oleh dokter pengirim dan tidak bisa diubah lagi.
        </DialogDescription>
      </DialogHeader>

      <div className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-xs">
          <dt className="text-muted-foreground">Pasien</dt>
          <dd className="font-medium text-slate-900">{data.pasien}</dd>
          <dt className="text-muted-foreground">Pemeriksaan</dt>
          <dd className="text-slate-900">{data.pemeriksaan}</dd>
          <dt className="text-muted-foreground">Penanda tangan</dt>
          <dd className="font-medium text-slate-900">{data.radiolog}</dd>
          <dt className="text-muted-foreground">Kesan</dt>
          <dd className="relative max-h-32 overflow-y-auto whitespace-pre-wrap text-slate-900">{data.kesan}</dd>
        </dl>

        {adaKritis && (
          <section aria-labelledby={`${uid}-kritis`} className="rounded-xl bg-rose-50/70 p-3 ring-1 ring-rose-200 ring-inset">
            <h3 id={`${uid}-kritis`} className="flex items-center gap-1.5 text-xs font-semibold text-rose-900">
              <Siren aria-hidden="true" className="size-3.5 text-rose-600" />
              Laporkan {data.kritis.length} temuan kritis
            </h3>
            <ul className="mt-1.5 flex flex-wrap gap-1">
              {data.kritis.map((k) => <li key={k} className="rounded-md bg-rose-600 px-1.5 py-px text-[11px] font-medium text-white">{k}</li>)}
            </ul>
            <p className="mt-2 text-[11px] text-rose-900">
              Hubungi <span className="font-semibold">{data.dokterPengirim}</span> ({data.unit}{data.kontakPengirim ? <>, <a href={`tel:${data.kontakPengirim}`} className="underline underline-offset-2 tabular-nums">{data.kontakPengirim}</a></> : null}), lalu catat siapa yang menerima laporan.
            </p>

            <div className="mt-3 grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
              <fieldset>
                <legend className="mb-1 text-[11px] font-medium text-slate-800">Cara melapor</legend>
                <RadioGroupPrimitive.Root
                  ref={refCara}
                  value={cara}
                  onValueChange={(v) => setCara(v as CaraLapor)}
                  aria-label="Cara melapor"
                  aria-invalid={salahCara || undefined}
                  aria-describedby={salahCara ? `${uid}-gc` : undefined}
                  className="flex flex-wrap gap-1"
                >
                  {CARA.map(({ v, ikon: Ikon }) => (
                    <RadioGroupPrimitive.Item
                      key={v}
                      value={v}
                      className={cn(
                        SENTUH,
                        "inline-flex h-7 items-center gap-1 rounded-md bg-white px-2 text-[11px] font-medium text-slate-700 ring-1 transition-colors ring-inset hover:bg-slate-50",
                        salahCara ? "ring-rose-400" : "ring-slate-200",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700",
                        "data-[state=checked]:bg-teal-50 data-[state=checked]:text-teal-900 data-[state=checked]:ring-2 data-[state=checked]:ring-teal-700",
                      )}
                    >
                      <Ikon aria-hidden="true" className="size-3" />{v}
                    </RadioGroupPrimitive.Item>
                  ))}
                </RadioGroupPrimitive.Root>
                {salahCara && <p id={`${uid}-gc`} className="mt-1 text-[11px] font-medium text-rose-700">Pilih cara melapor.</p>}
              </fieldset>
              <div>
                <label htmlFor={`${uid}-p`} className="mb-1 block text-[11px] font-medium text-slate-800">Diterima oleh</label>
                <Input
                  id={`${uid}-p`}
                  ref={refPenerima}
                  value={penerima}
                  onChange={(e) => setPenerima(e.target.value)}
                  autoComplete="off"
                  maxLength={120}
                  aria-invalid={salahPenerima || undefined}
                  aria-describedby={salahPenerima ? `${uid}-gp` : undefined}
                  className="h-7 bg-white text-xs md:text-xs"
                />
                {salahPenerima && <p id={`${uid}-gp`} className="mt-1 text-[11px] font-medium text-rose-700">Isi nama penerima laporan.</p>}
                <div className="mt-0.5 flex flex-wrap gap-x-3">
                  {data.calonPenerima.filter((nama) => nama !== penerima).map((nama) => (
                    <Button key={nama} type="button" variant="link" size="xs" className="h-auto max-w-full p-0 text-[11px]" onClick={() => setPenerima(nama)}>
                      <span className="truncate">Isi {nama}</span>
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {galat && (
          <p role="alert" className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800 ring-1 ring-rose-200 ring-inset">
            <AlertTriangle aria-hidden="true" className="mt-px size-3.5 shrink-0" />{galat}
          </p>
        )}
      </div>

      <DialogFooter className="flex-row justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
        <Button type="button" variant="outline" size="xs" onClick={onBatal} disabled={sibuk}>Kembali ke laporan</Button>
        <Button type="submit" size="xs" disabled={sibuk}>
          {sibuk ? <Spinner className="size-3" /> : <FileCheck2 aria-hidden="true" />}
          Tanda tangani &amp; rilis
        </Button>
      </DialogFooter>
    </form>
  );
}
