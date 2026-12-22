"use client";

// Worklist order Radiologi: deret alat (modalitas) · saringan tahap/unit/penanda/cari · urutan, tampilan
// Kartu ⇄ Daftar, halaman. Saringan dikendalikan induk supaya ubin ringkasan & peringatan temuan kritis
// bisa menyetelnya, dan angka ubin selalu sama dengan isi daftar. Tabel hanya dipakai bila wadah cukup
// lebar — di wadah sempit jatuh ke kartu. Komponen shadcn: Input · Select · Button · Empty · Skeleton.

import { useId, useMemo, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, LayoutGrid, List, ScanLine, Search, Siren, Timer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Segmen, SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import type { UnitAsalRad } from "../radShared";
import {
  adaSaringan, bebanPerModalitas, SARING_AWAL, saringkan, TAHAP, UNIT_CFG, URUT_LABEL, urutkan,
  type PenandaRad, type RadItem, type SaringanRad, type SaringTahap, type UrutRad,
} from "./radLanding";
import { DeretModalitas } from "./DeretModalitas";
import { KartuRad, TabelRad, type AksiRad } from "./KartuRad";

type Tampilan = "kartu" | "daftar";

const PER_HALAMAN = 12;
const KISI = "grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3";

const TAHAP_OPSI: { value: SaringTahap; label: string; dot?: string }[] = [
  { value: "aktif", label: "Berjalan" },
  { value: "belum", label: "Belum diterima", dot: TAHAP.belum.dot },
  { value: "periksa", label: "Siap diperiksa", dot: TAHAP.periksa.dot },
  { value: "ekspertise", label: "Ekspertise", dot: TAHAP.ekspertise.dot },
  { value: "selesai", label: "Dirilis", dot: TAHAP.selesai.dot },
  { value: "semua", label: "Semua" },
];
const PENANDA_OPSI: { value: PenandaRad; label: string; ikon: typeof Siren }[] = [
  { value: "cito", label: "CITO", ikon: Siren },
  { value: "kritis", label: "Temuan kritis", ikon: AlertTriangle },
  { value: "lewat", label: "Lewat target", ikon: Timer },
];
const UNIT = Object.keys(UNIT_CFG) as UnitAsalRad[];

// Tampilan & urutan dipertahankan selama sesi tab (memori, bukan storage).
let tampilanTerakhir: Tampilan = "kartu";
let urutTerakhir: UrutRad = "prioritas";

export function WorklistRad({
  items, saring, onSaring, now, siap, aksi,
}: {
  items: readonly RadItem[];
  saring: SaringanRad;
  onSaring: (s: SaringanRad) => void;
  now: number;
  siap: boolean;
  aksi: AksiRad;
}) {
  const judulId = useId();
  const [urut, setUrutState] = useState<UrutRad>(urutTerakhir);
  const [tampilan, setTampilanState] = useState<Tampilan>(tampilanTerakhir);
  // Halaman melekat pada saringan yang melahirkannya → ganti saringan otomatis kembali ke halaman 1.
  const [posisi, setPosisi] = useState<{ saring: SaringanRad; hal: number }>({ saring, hal: 1 });

  const setUrut = (u: UrutRad) => { urutTerakhir = u; setUrutState(u); };
  const setTampilan = (t: Tampilan) => { tampilanTerakhir = t; setTampilanState(t); };
  const ubah = (p: Partial<SaringanRad>) => onSaring({ ...saring, ...p });

  // Angka tiap opsi = isi daftar bila opsi itu dipilih (saringan lain tetap berlaku).
  const nTahap = useMemo(() => {
    const n = {} as Record<SaringTahap, number>;
    for (const o of TAHAP_OPSI) n[o.value] = saringkan(items, { ...saring, tahap: o.value }, now).length;
    return n;
  }, [items, saring, now]);
  const nUnit = useMemo(() => {
    const dasar = saringkan(items, saring, now, "unit");
    const n: Record<string, number> = { Semua: dasar.length };
    for (const it of dasar) n[it.unitAsal] = (n[it.unitAsal] ?? 0) + 1;
    return n;
  }, [items, saring, now]);
  const beban = useMemo(() => bebanPerModalitas(items), [items]);
  const tersaring = useMemo(() => urutkan(saringkan(items, saring, now), urut), [items, saring, now, urut]);

  const total = Math.max(1, Math.ceil(tersaring.length / PER_HALAMAN));
  const hal = posisi.saring === saring ? Math.min(posisi.hal, total) : 1;
  const tampil = tersaring.slice((hal - 1) * PER_HALAMAN, hal * PER_HALAMAN);
  const disaring = adaSaringan(saring);

  const keHalaman = (h: number) => setPosisi({ saring, hal: h });
  const reset = () => onSaring({ ...SARING_AWAL, tahap: saring.tahap });
  const togglePenanda = (p: PenandaRad) =>
    ubah({ penanda: saring.penanda.includes(p) ? saring.penanda.filter((x) => x !== p) : [...saring.penanda, p] });

  return (
    <section aria-labelledby={judulId} className="@container flex flex-col gap-3">
      <h2 id={judulId} className="sr-only">Worklist order radiologi</h2>

      <DeretModalitas beban={beban} value={saring.modalitas} onChange={(modalitas) => ubah({ modalitas })} />

      {/* Saringan */}
      <div className="flex flex-col gap-2 rounded-xl bg-white p-2.5 shadow-xs ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <Segmen
            label="Tahap order"
            value={saring.tahap}
            onChange={(tahap) => ubah({ tahap })}
            opsi={TAHAP_OPSI.map((o) => ({ ...o, n: nTahap[o.value] }))}
          />
          <div className="ml-auto flex items-center gap-1.5">
            <Select value={urut} onValueChange={(v) => setUrut(v as UrutRad)}>
              <SelectTrigger size="sm" aria-label="Urutkan" className="w-auto bg-white text-xs data-[size=sm]:h-7">
                <SelectValue />
              </SelectTrigger>
              <SelectContent data-accent="teal">
                {(Object.keys(URUT_LABEL) as UrutRad[]).map((u) => (
                  <SelectItem key={u} value={u} className="text-xs">{URUT_LABEL[u]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Segmen
              label="Tampilan"
              value={tampilan}
              onChange={setTampilan}
              className="hidden @4xl:inline-flex"
              opsi={[
                { value: "kartu", label: <><LayoutGrid aria-hidden="true" className="size-3.5" /><span className="sr-only">Kartu</span></> },
                { value: "daftar", label: <><List aria-hidden="true" className="size-3.5" /><span className="sr-only">Daftar</span></> },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <search className="relative min-w-48 flex-1 basis-56">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              value={saring.q}
              onChange={(e) => ubah({ q: e.target.value })}
              placeholder="Cari pasien, No. RM, ACSN, pemeriksaan, dokter…"
              aria-label="Cari order radiologi"
              className="h-7 bg-white pl-8 text-xs"
            />
          </search>
          <Segmen
            label="Unit asal"
            value={saring.unit}
            onChange={(unit) => ubah({ unit })}
            opsi={[
              { value: "Semua" as const, label: "Semua unit", n: nUnit.Semua },
              ...UNIT.map((u) => ({ value: u, label: UNIT_CFG[u].singkat, dot: UNIT_CFG[u].dot, n: nUnit[u] ?? 0 })),
            ]}
          />
          <div role="group" aria-label="Penanda" className="flex flex-wrap items-center gap-1">
            {PENANDA_OPSI.map(({ value, label, ikon: Ikon }) => {
              const on = saring.penanda.includes(value);
              return (
                <Button
                  key={value}
                  variant="outline"
                  size="xs"
                  aria-pressed={on}
                  onClick={() => togglePenanda(value)}
                  className={cn(
                    SENTUH, "shadow-none",
                    on ? "border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 hover:text-rose-900" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                  )}
                >
                  <Ikon aria-hidden="true" />
                  {label}
                </Button>
              );
            })}
          </div>
          {disaring && (
            <Button variant="ghost" size="xs" onClick={reset} className="text-slate-600">
              <X aria-hidden="true" /> Bersihkan
            </Button>
          )}
        </div>
      </div>

      <p role="status" className="text-[11px] text-muted-foreground tabular-nums">
        {siap ? <>{tersaring.length} order{total > 1 && <> · halaman {hal} dari {total}</>}</> : "Memuat order…"}
      </p>

      {/* Isi */}
      {!siap ? (
        <div className={KISI} aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-56 rounded-xl bg-white" />)}
        </div>
      ) : tampil.length === 0 ? (
        <Empty className="rounded-xl bg-white py-10 shadow-xs ring-1 ring-slate-200">
          <EmptyHeader>
            <EmptyMedia variant="icon"><ScanLine aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">
              {disaring ? "Tidak ada order yang cocok" : saring.tahap === "selesai" ? "Belum ada laporan dirilis hari ini" : "Tidak ada order di tahap ini"}
            </EmptyTitle>
            <EmptyDescription className="text-xs">
              {disaring ? "Ubah kata kunci atau saringan." : "Order dari IGD, rawat inap, dan rawat jalan muncul di sini otomatis."}
            </EmptyDescription>
          </EmptyHeader>
          {disaring && <Button variant="outline" size="xs" onClick={reset} className="bg-white">Bersihkan saringan</Button>}
        </Empty>
      ) : (
        <>
          {tampilan === "daftar" && (
            <div className="hidden @4xl:block">
              <TabelRad items={tampil} now={now} aksi={aksi} judulId={judulId} />
            </div>
          )}
          <ul className={cn(KISI, tampilan === "daftar" && "@4xl:hidden")}>
            {tampil.map((it) => <li key={it.id}><KartuRad it={it} now={now} aksi={aksi} /></li>)}
          </ul>
        </>
      )}

      {total > 1 && (
        <nav aria-label="Halaman order" className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {(hal - 1) * PER_HALAMAN + 1}–{Math.min(hal * PER_HALAMAN, tersaring.length)} dari {tersaring.length}
          </span>
          <span className="flex items-center gap-1">
            <Button variant="outline" size="icon-xs" onClick={() => keHalaman(hal - 1)} disabled={hal <= 1} className="bg-white" aria-label="Halaman sebelumnya">
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="px-1 text-[11px] text-slate-600 tabular-nums">{hal} / {total}</span>
            <Button variant="outline" size="icon-xs" onClick={() => keHalaman(hal + 1)} disabled={hal >= total} className="bg-white" aria-label="Halaman berikutnya">
              <ChevronRight aria-hidden="true" />
            </Button>
          </span>
        </nav>
      )}
    </section>
  );
}
