"use client";

// Dialog pelaporan nilai kritis sebelum hasil disimpan: per parameter kritis dicatat cara melapor dan
// siapa yang menerima laporan (dokter/perawat penanggung jawab). Pelapor = analis (akun login).
// Isian dinilai saat dikirim; fokus pindah ke isian pertama yang belum lengkap. Batal = kembali ke
// entry hasil tanpa menyimpan. Komponen shadcn: Dialog · RadioGroup (chip) · Input · Button.

import { useId, useRef, useState, type FormEvent } from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { AlertTriangle, MessageSquare, PhoneCall, Siren, UserRound, Users } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import type { NilaiKritis } from "@/lib/lab/aturanHasil";
import type { LaporanKritisInput } from "@/lib/schemas/lab/labResult";

type Metode = LaporanKritisInput["metode"];

const METODE: { v: Metode; ikon: typeof PhoneCall }[] = [
  { v: "Telepon", ikon: PhoneCall },
  { v: "Langsung", ikon: Users },
  { v: "WhatsApp", ikon: MessageSquare },
  { v: "SMS", ikon: MessageSquare },
];

export function KonfirmasiKritisDialog({
  open, onOpenChange, items, pelapor, tujuan, sibuk, onKonfirmasi,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  items: NilaiKritis[];
  pelapor: string;
  /** Unit & dokter pengirim — petunjuk kepada siapa melapor. */
  tujuan: string;
  sibuk: boolean;
  onKonfirmasi: (laporan: LaporanKritisInput[]) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!sibuk) onOpenChange(v); }}>
      <DialogContent data-accent="sky" className="max-h-[90dvh] gap-0 overflow-hidden p-0 sm:max-w-xl">
        {open && <IsiDialog items={items} pelapor={pelapor} tujuan={tujuan} sibuk={sibuk} onBatal={() => onOpenChange(false)} onKonfirmasi={onKonfirmasi} />}
      </DialogContent>
    </Dialog>
  );
}

function IsiDialog({ items, pelapor, tujuan, sibuk, onBatal, onKonfirmasi }: {
  items: NilaiKritis[]; pelapor: string; tujuan: string; sibuk: boolean;
  onBatal: () => void; onKonfirmasi: (laporan: LaporanKritisInput[]) => void;
}) {
  const uid = useId();
  const [isi, setIsi] = useState(() => items.map(() => ({ metode: undefined as Metode | undefined, kepada: "" })));
  const [dicoba, setDicoba] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const ubah = (idx: number, patch: Partial<(typeof isi)[number]>) =>
    setIsi((p) => p.map((x, i) => (i === idx ? { ...x, ...patch } : x)));

  function kirim(e: FormEvent) {
    e.preventDefault();
    setDicoba(true);
    const laporan = isi.flatMap(({ metode, kepada }, i) =>
      metode && kepada.trim() ? [{ rowKey: items[i].rowKey, metode, konfirmasiOleh: kepada.trim() }] : [],
    );
    if (laporan.length < items.length) {
      const kurang = isi.findIndex((x) => !x.metode || !x.kepada.trim());
      const sel = !isi[kurang].metode ? `#${CSS.escape(`${uid}-m-${kurang}`)} [role=radio]` : `#${CSS.escape(`${uid}-k-${kurang}`)}`;
      formRef.current?.querySelector<HTMLElement>(sel)?.focus();
      return;
    }
    onKonfirmasi(laporan);
  }

  return (
    <form ref={formRef} onSubmit={kirim} noValidate className="flex max-h-[90dvh] flex-col">
      <DialogHeader className="gap-1 border-b border-rose-100 bg-rose-50/70 px-5 pt-5 pb-3.5 text-left">
        <DialogTitle className="flex items-center gap-2 text-sm font-semibold text-rose-900">
          <span className="flex size-7 items-center justify-center rounded-lg bg-rose-600 text-white"><Siren aria-hidden="true" className="size-4" /></span>
          Laporkan {items.length} nilai kritis
        </DialogTitle>
        <DialogDescription className="text-xs text-rose-800">
          Laporkan segera ke {tujuan} dan catat penerimanya. Hasil baru tersimpan sesudah semua nilai kritis dilaporkan.
        </DialogDescription>
      </DialogHeader>

      <ol className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-5 py-4">
        {items.map((it, idx) => {
          const salahMetode = dicoba && !isi[idx].metode;
          const salahKepada = dicoba && !isi[idx].kepada.trim();
          return (
            <li key={it.rowKey} className="rounded-xl bg-white p-3 ring-1 ring-rose-200 ring-inset">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <p className="text-[13px] font-semibold text-slate-900">{it.testNama}</p>
                <p className="text-xs tabular-nums">
                  <span className="font-semibold text-rose-700">{it.nilai}</span>
                  <span className="text-muted-foreground"> · batas kritis {it.threshold}</span>
                </p>
              </div>

              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-[auto_minmax(0,1fr)]">
                <fieldset>
                  <legend className="mb-1 text-[11px] font-medium text-slate-700">Cara melapor</legend>
                  <RadioGroupPrimitive.Root
                    id={`${uid}-m-${idx}`}
                    value={isi[idx].metode ?? ""}
                    onValueChange={(v) => ubah(idx, { metode: v as Metode })}
                    aria-label={`Cara melapor ${it.testNama}`}
                    aria-invalid={salahMetode || undefined}
                    className="flex flex-wrap gap-1"
                  >
                    {METODE.map(({ v, ikon: Ikon }) => (
                      <RadioGroupPrimitive.Item
                        key={v}
                        value={v}
                        className={cn(
                          SENTUH,
                          "inline-flex h-6 items-center gap-1 rounded-md bg-white px-2 text-[11px] font-medium text-slate-700 ring-1 ring-inset transition-colors",
                          salahMetode ? "ring-rose-300" : "ring-slate-200",
                          "hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600",
                          "data-[state=checked]:bg-rose-50 data-[state=checked]:text-rose-900 data-[state=checked]:ring-2 data-[state=checked]:ring-rose-600",
                        )}
                      >
                        <Ikon aria-hidden="true" className="size-3" />{v}
                      </RadioGroupPrimitive.Item>
                    ))}
                  </RadioGroupPrimitive.Root>
                  {salahMetode && <p className="mt-1 text-[11px] font-medium text-rose-700">Pilih cara melapor.</p>}
                </fieldset>
                <div>
                  <label htmlFor={`${uid}-k-${idx}`} className="mb-1 block text-[11px] font-medium text-slate-700">Diterima oleh</label>
                  <Input
                    id={`${uid}-k-${idx}`}
                    value={isi[idx].kepada}
                    onChange={(e) => ubah(idx, { kepada: e.target.value })}
                    placeholder="Nama dokter / perawat"
                    autoComplete="off"
                    enterKeyHint="next"
                    aria-invalid={salahKepada || undefined}
                    aria-describedby={salahKepada ? `${uid}-k-${idx}-g` : undefined}
                    className="h-7 text-xs md:text-xs"
                  />
                  {salahKepada && <p id={`${uid}-k-${idx}-g`} className="mt-1 text-[11px] font-medium text-rose-700">Isi nama penerima laporan.</p>}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <p className="mx-5 mb-3 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900 ring-1 ring-amber-200 ring-inset">
        <AlertTriangle aria-hidden="true" className="mt-px size-3.5 shrink-0 text-amber-600" />
        Minta penerima membacakan ulang nama pasien dan nilai yang dilaporkan sebelum menutup pembicaraan.
      </p>

      <DialogFooter className="flex-row flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:justify-between">
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
          <UserRound aria-hidden="true" className="size-3.5 shrink-0" />
          Pelapor <span className="truncate font-medium text-slate-800">{pelapor || "—"}</span>
        </span>
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="outline" size="xs" onClick={onBatal} disabled={sibuk}>Kembali ke hasil</Button>
          <Button type="submit" size="xs" disabled={sibuk} className="bg-rose-600 text-white hover:bg-rose-700">
            {sibuk ? <Spinner className="size-3" /> : <Siren aria-hidden="true" />}
            Catat laporan &amp; simpan hasil
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}
