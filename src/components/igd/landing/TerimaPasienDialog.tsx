"use client";

// Dialog "Terima pasien" — pilih bed di ruangan IGD yang dipilih saat pendaftaran (bed tersedia saja)
// lalu transisi receive (Registered/Queued → InService, bed → Occupied). Pilihan bed = kartu radio
// (shadcn RadioGroup) agar semua opsi terlihat tanpa membuka dropdown; "Tanpa bed" selalu ada untuk
// pasien yang masih di area triase. Tombol Terima tidak dinonaktifkan untuk validasi — bila belum
// memilih, pesan tampil & fokus pindah ke grup pilihan. Selama proses dialog tak bisa ditutup.
// Komponen shadcn: Dialog · RadioGroup · Button · Spinner.

import { useId, useRef, useState } from "react";
import { BedDouble, Check, ClipboardPlus, UserCheck } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";
import type { LocationNode } from "@/components/master/ruangan/ruanganShared";
import { PENJAMIN_LABEL, inisial, type IgdItem } from "./igdLanding";
import { TriaseLencana } from "./igdUi";

const TANPA = "__tanpa__";

export function TerimaPasienDialog({
  item, rooms, dipakai, busy, bolehTriase, onConfirm, onTriase, onClose,
}: {
  item: IgdItem | null;
  rooms: readonly LocationNode[];
  dipakai: ReadonlySet<string>;
  busy: boolean;
  bolehTriase: boolean;
  onConfirm: (bedId: string | undefined) => void;
  onTriase: (it: IgdItem) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={item !== null} onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent
        data-accent="emerald"
        showCloseButton={!busy}
        onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }}
        onInteractOutside={(e) => { if (busy) e.preventDefault(); }}
        className="max-h-[min(90dvh,40rem)] gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        {item && (
          <IsiTerima
            key={item.id}
            item={item}
            rooms={rooms}
            dipakai={dipakai}
            busy={busy}
            bolehTriase={bolehTriase}
            onConfirm={onConfirm}
            onTriase={onTriase}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function IsiTerima({
  item, rooms, dipakai, busy, bolehTriase, onConfirm, onTriase,
}: {
  item: IgdItem;
  rooms: readonly LocationNode[];
  dipakai: ReadonlySet<string>;
  busy: boolean;
  bolehTriase: boolean;
  onConfirm: (bedId: string | undefined) => void;
  onTriase: (it: IgdItem) => void;
}) {
  const id = useId();
  const grupRef = useRef<HTMLDivElement>(null);
  // Bed hanya dari ruangan yang dipilih saat pendaftaran (pointer ruangan kunjungan tak berubah saat
  // receive); bila belum ada ruangan → semua ruangan IGD.
  const ruang = item.ruanganId ? rooms.filter((r) => r.id === item.ruanganId) : rooms;
  const opsi = ruang.flatMap((r) =>
    r.beds.filter((b) => b.status === "active" && !dipakai.has(b.id)).map((b) => ({ ...b, ruang: r.name })),
  );
  const [pilih, setPilih] = useState(opsi.length === 0 ? TANPA : "");
  const [galat, setGalat] = useState(false);

  function terima() {
    if (busy) return;
    if (!pilih) {
      setGalat(true);
      grupRef.current?.querySelector<HTMLElement>("[role=radio]")?.focus();
      return;
    }
    onConfirm(pilih === TANPA ? undefined : pilih);
  }

  const kartu = cn(
    "group/bed relative flex cursor-pointer items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-left ring-1 ring-slate-200 ring-inset transition-colors outline-none",
    "hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring",
    "data-[state=checked]:bg-emerald-50 data-[state=checked]:ring-2 data-[state=checked]:ring-emerald-500",
    "pointer-coarse:min-h-11",
  );

  return (
    <div className="flex max-h-[inherit] min-h-0 flex-col">
      <DialogHeader className="gap-1 border-b border-slate-100 p-4 text-left">
        <DialogTitle className="text-sm">Terima pasien di IGD</DialogTitle>
        <DialogDescription className="text-xs">
          Pasien mulai ditangani dan rekam medis dapat dibuka. Bed yang dipilih langsung tercatat terisi.
        </DialogDescription>
      </DialogHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4">
        <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 p-2.5">
          <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-slate-700 shadow-xs">
            {inisial(item.nama)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-slate-900">{item.nama}</p>
            <p className="truncate text-[11px] text-slate-500 tabular-nums">
              {item.noRM} · {item.noKunjungan} · {PENJAMIN_LABEL[item.penjamin] ?? item.penjamin}
            </p>
            {item.keluhan && <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-600">{item.keluhan}</p>}
          </div>
          <TriaseLencana triase={item.triase} />
        </div>

        {!item.triase && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
            <span className="min-w-0 flex-1 basis-48">Pasien belum ditriase. Triase bisa dilakukan sekarang, atau dari rekam medis sesudah diterima.</span>
            {bolehTriase && (
              <Button variant="outline" size="xs" onClick={() => onTriase(item)} disabled={busy} className="bg-white">
                <ClipboardPlus aria-hidden="true" /> Triase dulu
              </Button>
            )}
          </div>
        )}

        <fieldset className="flex flex-col gap-2">
          <legend id={`${id}-leg`} className="mb-1 text-xs font-medium text-slate-700">
            Bed {ruang.length === 1 ? <>di {ruang[0].name}</> : "IGD"} <span aria-hidden="true" className="text-rose-600">*</span>
          </legend>
          <RadioGroup
            ref={grupRef}
            value={pilih}
            onValueChange={(v) => { setPilih(v); setGalat(false); }}
            aria-labelledby={`${id}-leg`}
            aria-required
            aria-invalid={galat || undefined}
            aria-describedby={galat ? `${id}-galat` : `${id}-ket`}
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
          >
            {opsi.map((b) => (
              <RadioGroupPrimitive.Item key={b.id} value={b.id} disabled={busy} className={kartu}>
                <BedDouble aria-hidden="true" className="size-3.5 shrink-0 text-slate-400 group-data-[state=checked]/bed:text-emerald-700" />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-slate-900 tabular-nums">{b.kode}</span>
                  <span className="block truncate text-[10px] text-slate-500">{ruang.length > 1 ? b.ruang : b.name}</span>
                </span>
                <Check aria-hidden="true" className="ml-auto hidden size-3.5 shrink-0 text-emerald-700 group-data-[state=checked]/bed:block" />
              </RadioGroupPrimitive.Item>
            ))}
            <RadioGroupPrimitive.Item value={TANPA} disabled={busy} className={cn(kartu, "col-span-2 sm:col-span-3")}>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-slate-900">Tanpa bed</span>
                <span className="block text-[10px] text-slate-500">Pasien masih di area triase / bed ditentukan kemudian</span>
              </span>
              <Check aria-hidden="true" className="ml-auto hidden size-3.5 shrink-0 text-emerald-700 group-data-[state=checked]/bed:block" />
            </RadioGroupPrimitive.Item>
          </RadioGroup>
          <p id={`${id}-ket`} className={cn("text-[11px] text-slate-500", galat && "hidden")}>
            {opsi.length === 0
              ? ruang.length === 0 ? "Belum ada ruangan IGD di master." : "Tidak ada bed tersedia di ruangan ini."
              : `${opsi.length} bed tersedia.`}
          </p>
          <p id={`${id}-galat`} role="alert" className={cn("text-[11px] font-medium text-rose-700", !galat && "hidden")}>
            Pilih bed atau &ldquo;Tanpa bed&rdquo; sebelum menerima pasien.
          </p>
        </fieldset>
      </div>

      <DialogFooter className="gap-2 border-t border-slate-100 p-3 sm:gap-2">
        <DialogClose asChild>
          <Button variant="outline" size="xs" disabled={busy}>Batal</Button>
        </DialogClose>
        <Button size="xs" onClick={terima} aria-disabled={busy} className="bg-emerald-600 text-white hover:bg-emerald-700 aria-disabled:opacity-70">
          {busy ? <Spinner /> : <UserCheck aria-hidden="true" />}
          {busy ? "Menerima…" : "Terima pasien"}
        </Button>
      </DialogFooter>
    </div>
  );
}
