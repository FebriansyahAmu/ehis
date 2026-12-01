"use client";

// Bagian "Waktu & tempat kejadian" (semua jenis): tanggal & jam DIKETIK (+ pintasan Hari ini /
// Kemarin / Sekarang), provinsi = combobox shadcn (Popover + Command) dari master wilayah
// Kemendagri (GET /wilayah, cadangan daftar 38 provinsi), lokasi, kronologi (+ penghitung).
// Kode wilayah BPJS (lokasiLaka SEP) berbeda dari Kemendagri → belum dikirim ke SEP.

import { useEffect, useState } from "react";
import { Check, ChevronsUpDown, CloudOff, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { MEDAN_INPUT, SENTUH_IKON } from "@/components/registration/pasien-baru/pasienBaruShared";
import { listWilayah } from "@/lib/api/wilayah";
import { cn } from "@/lib/ui/utils";
import { Bagian, InputDiketik } from "./kecelakaanShared";
import { MAKS, PROVINSI_LIST, type KecelakaanDraft, type SetDraft } from "./kecelakaanTypes";
import { fmtTanggalPanjang, geserTanggal, keTeksTanggal, sekarang, uraiJam, uraiTanggal } from "./kecelakaanWaktu";

// Daftar provinsi dimuat sekali per sesi (38 baris, jarang berubah).
let cacheProvinsi: Promise<{ nama: string[]; lokal: boolean }> | null = null;
function muatProvinsi() {
  cacheProvinsi ??= listWilayah({ level: 1 })
    .then((rows) => (rows.length ? { nama: rows.map((r) => r.nama), lokal: false } : { nama: [...PROVINSI_LIST], lokal: true }))
    .catch(() => {
      cacheProvinsi = null; // coba lagi saat dibuka berikutnya
      return { nama: [...PROVINSI_LIST], lokal: true };
    });
  return cacheProvinsi;
}

function PilihProvinsi({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const [buka, setBuka] = useState(false);
  const [daftar, setDaftar] = useState<{ nama: string[]; lokal: boolean } | null>(null);

  useEffect(() => {
    if (!buka || daftar) return;
    let batal = false;
    void muatProvinsi().then((d) => {
      if (!batal) setDaftar(d);
    });
    return () => {
      batal = true;
    };
  }, [buka, daftar]);

  const nama: readonly string[] = daftar?.nama ?? PROVINSI_LIST;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-[11px] font-medium text-slate-600">Provinsi</label>
      <div className="flex items-center gap-1">
        <Popover open={buka} onOpenChange={setBuka}>
          <PopoverTrigger asChild>
            <button
              type="button"
              id={id}
              className={cn(
                "flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-left text-sm outline-none transition-colors",
                "focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60",
                value ? "bg-slate-100 text-slate-900 hover:bg-slate-200/70" : "bg-slate-100 text-muted-foreground hover:bg-slate-200/70",
              )}
            >
              <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-slate-500" />
              <span className="min-w-0 flex-1 truncate">{value || "Pilih provinsi…"}</span>
              <ChevronsUpDown aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" sideOffset={6} data-accent="emerald" className="z-60 w-(--radix-popover-trigger-width) min-w-64 p-0">
            <Command label="Pilih provinsi kejadian">
              <CommandInput placeholder="Ketik nama provinsi…" className="text-base md:text-sm" />
              <CommandList className="max-h-64">
                <CommandEmpty className="px-3 py-5 text-center text-xs text-muted-foreground">Provinsi tidak ditemukan.</CommandEmpty>
                <CommandGroup>
                  {nama.map((n) => (
                    <CommandItem
                      key={n}
                      value={n}
                      onSelect={() => {
                        onChange(n);
                        setBuka(false);
                      }}
                      className="gap-2 py-1.5 text-xs"
                    >
                      <Check aria-hidden="true" className={cn("size-3.5 text-emerald-700", n === value ? "opacity-100" : "opacity-0")} />
                      {n}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
              {daftar?.lokal && (
                <p className="flex items-center gap-1.5 border-t border-slate-100 bg-amber-50/70 px-3 py-1.5 text-[11px] text-amber-900">
                  <CloudOff aria-hidden="true" className="size-3" />
                  Daftar cadangan — master wilayah tidak terjangkau
                </p>
              )}
            </Command>
          </PopoverContent>
        </Popover>
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => onChange("")}
            aria-label={`Kosongkan provinsi ${value}`}
            className={cn(SENTUH_IKON, "text-slate-500")}
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}

export function KejadianSection({ idDasar, draft, setDraft }: { idDasar: string; draft: KecelakaanDraft; setDraft: SetDraft }) {
  const sisaKronologi = MAKS.kronologi - draft.kronologi.length;
  const set = <K extends keyof KecelakaanDraft>(k: K, v: KecelakaanDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <Bagian
      id={`${idDasar}-kejadian`}
      ikon={MapPin}
      judul="Waktu & tempat kejadian"
      ket="Dipakai untuk SEP, laporan polisi, dan berkas klaim."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <InputDiketik
          id={`${idDasar}-tanggal`}
          label="Tanggal kejadian"
          value={draft.tanggal}
          onChange={(v) => set("tanggal", v)}
          urai={uraiTanggal}
          keTeks={keTeksTanggal}
          placeholder="hh/bb/tttt"
          contoh="Format hari/bulan/tahun, mis. 12/03/2026"
          pratinjau={fmtTanggalPanjang}
          pintasan={[
            { label: "Hari ini", nilai: () => sekarang().ymd },
            { label: "Kemarin", nilai: () => geserTanggal(sekarang().ymd, -1) },
          ]}
        />
        <InputDiketik
          id={`${idDasar}-waktu`}
          label="Jam kejadian"
          value={draft.waktu}
          onChange={(v) => set("waktu", v)}
          urai={uraiJam}
          keTeks={(v) => v}
          placeholder="jj:mm"
          contoh="Format 24 jam, mis. 14:30"
          lebar="sm:w-24"
          pintasan={[{ label: "Sekarang", nilai: () => sekarang().hm }]}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
        <PilihProvinsi id={`${idDasar}-provinsi`} value={draft.provinsi} onChange={(v) => set("provinsi", v)} />
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={`${idDasar}-lokasi`} className="text-[11px] font-medium text-slate-600">Lokasi kejadian</label>
          <Input
            id={`${idDasar}-lokasi`}
            value={draft.lokasi}
            onChange={(e) => set("lokasi", e.target.value)}
            placeholder="Nama jalan / simpang / km / area"
            maxLength={MAKS.lokasi}
            autoComplete="off"
            className={MEDAN_INPUT}
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={`${idDasar}-kronologi`} className="text-[11px] font-medium text-slate-600">Kronologi singkat</label>
        <Textarea
          id={`${idDasar}-kronologi`}
          value={draft.kronologi}
          onChange={(e) => set("kronologi", e.target.value)}
          placeholder="Apa yang terjadi, siapa yang terlibat, bagaimana pasien dibawa ke RS…"
          maxLength={MAKS.kronologi}
          aria-describedby={`${idDasar}-kronologi-hint`}
          className="min-h-20 rounded-lg border-0 bg-slate-100 text-base leading-relaxed shadow-none focus-visible:bg-white focus-visible:ring-ring/40 md:text-sm"
        />
        <p id={`${idDasar}-kronologi-hint`} className="flex justify-between gap-2 text-[11px] text-muted-foreground">
          <span>Juga dipakai sebagai pengganti sementara bila laporan polisi belum ada.</span>
          <span className={cn("shrink-0 tabular-nums", sisaKronologi < 100 && "font-medium text-amber-800")}>
            {draft.kronologi.length}/{MAKS.kronologi}
          </span>
        </p>
      </div>
    </Bagian>
  );
}
