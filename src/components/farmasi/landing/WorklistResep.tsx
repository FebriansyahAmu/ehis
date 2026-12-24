"use client";

// Worklist resep Farmasi: saringan tahap (dikendalikan induk — ubin ringkasan bisa menyetelnya) ·
// unit asal · penanda (HAM / CITO / obat pulang / lewat target) · cari · urutan, tampilan Kartu ⇄
// Daftar, halaman. Tabel hanya dipakai bila wadah cukup lebar — di wadah sempit jatuh ke kartu.
// Komponen shadcn: Input · Select · Button · Empty.

import { useId, useMemo, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Home, LayoutGrid, List, Pill, Search, Siren, Ticket, Timer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Segmen, SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import type { UnitAsal } from "../farmasiShared";
import { berjalan, statusTat, TAHAP, UNIT_CFG, URUT_LABEL, urutkan, type ResepItem, type TahapResep, type UrutResep } from "./farmasiLanding";
import { KartuResep, TabelResep, type AksiResep } from "./KartuResep";
import { antreanResep, resepTanpaNomor } from "../antrean/NomorFarmasi";
import type { NomorResep } from "../antrean/useNomorResep";

export type SaringTahap = "aktif" | "belum" | "telaah" | "siapkan" | "selesai" | "kembali" | "semua";
type Penanda = "ham" | "cito" | "pulang" | "lewat" | "tanpaNomor";
type Tampilan = "kartu" | "daftar";

const PER_HALAMAN = 12;
const TAHAP_OPSI: { value: SaringTahap; label: string; dot?: string }[] = [
  { value: "aktif", label: "Berjalan" },
  { value: "belum", label: "Belum diterima", dot: TAHAP.belum.dot },
  { value: "telaah", label: "Telaah", dot: TAHAP.telaah.dot },
  { value: "siapkan", label: "Dispensasi", dot: TAHAP.siapkan.dot },
  { value: "selesai", label: "Diserahkan", dot: TAHAP.selesai.dot },
  { value: "kembali", label: "Dikembalikan", dot: TAHAP.kembali.dot },
  { value: "semua", label: "Semua" },
];
const PENANDA_OPSI: { value: Penanda; label: string; ikon: typeof Pill; aktif: string }[] = [
  { value: "cito", label: "CITO", ikon: Siren, aktif: "bg-rose-50 text-rose-800 ring-rose-300" },
  { value: "ham", label: "HAM", ikon: AlertTriangle, aktif: "bg-rose-50 text-rose-800 ring-rose-300" },
  { value: "lewat", label: "Lewat target", ikon: Timer, aktif: "bg-rose-50 text-rose-800 ring-rose-300" },
  { value: "pulang", label: "Obat pulang", ikon: Home, aktif: "bg-sky-50 text-sky-800 ring-sky-300" },
  { value: "tanpaNomor", label: "Belum ambil nomor", ikon: Ticket, aktif: "bg-amber-50 text-amber-800 ring-amber-300" },
];

const cocokTahap = (it: ResepItem, t: SaringTahap): boolean =>
  t === "semua" ? true
    : t === "aktif" ? berjalan(it)
      : t === "siapkan" ? it.tahap === "siapkan" || it.tahap === "serahkan"
        : it.tahap === (t as TahapResep);

// Tampilan dipertahankan selama sesi tab (memori, bukan storage).
let tampilanTerakhir: Tampilan = "kartu";

export function WorklistResep({
  items, tahap, onTahap, penanda, onPenanda, now, memuat, aksi, nomor,
}: {
  items: readonly ResepItem[];
  tahap: SaringTahap;
  onTahap: (t: SaringTahap) => void;
  penanda: ReadonlySet<Penanda>;
  onPenanda: (p: ReadonlySet<Penanda>) => void;
  now: number;
  memuat: boolean;
  aksi: AksiResep;
  nomor: NomorResep | null;
}) {
  const judulId = useId();
  const [q, setQ] = useState("");
  const [unit, setUnit] = useState<UnitAsal | "Semua">("Semua");
  const [urut, setUrut] = useState<UrutResep>("prioritas");
  const [tampilan, setTampilanState] = useState<Tampilan>(tampilanTerakhir);
  const [halaman, setHalaman] = useState(1);
  const perKunjungan = nomor?.perKunjungan;
  const setTampilan = (t: Tampilan) => { tampilanTerakhir = t; setTampilanState(t); };

  // Saringan selain tahap → dasar angka tiap opsi tahap (angka = isi daftar bila dipilih).
  const dasar = useMemo(() => {
    const kata = q.trim().toLowerCase();
    return items.filter((it) =>
      (unit === "Semua" || it.unit === unit) &&
      (!kata || it.cari.includes(kata) || antreanResep(it, perKunjungan)?.nomorFarmasi?.toLowerCase().includes(kata)) &&
      (!penanda.has("ham") || it.hasHAM) &&
      (!penanda.has("cito") || it.prioritas === "CITO") &&
      (!penanda.has("pulang") || it.isObatPulang) &&
      (!penanda.has("lewat") || (berjalan(it) && statusTat(it, now) === "lewat")) &&
      (!penanda.has("tanpaNomor") || resepTanpaNomor(it, antreanResep(it, perKunjungan))),
    );
  }, [items, q, unit, penanda, now, perKunjungan]);

  const nTahap = useMemo(() => {
    const n = {} as Record<SaringTahap, number>;
    for (const o of TAHAP_OPSI) n[o.value] = dasar.filter((it) => cocokTahap(it, o.value)).length;
    return n;
  }, [dasar]);
  const nUnit = useMemo(() => {
    const n: Record<string, number> = { Semua: 0 };
    for (const it of items) if (cocokTahap(it, tahap)) { n.Semua++; n[it.unit] = (n[it.unit] ?? 0) + 1; }
    return n;
  }, [items, tahap]);

  const tersaring = useMemo(() => urutkan(dasar.filter((it) => cocokTahap(it, tahap)), urut), [dasar, tahap, urut]);
  const total = Math.max(1, Math.ceil(tersaring.length / PER_HALAMAN));
  const hal = Math.min(halaman, total);
  const tampil = tersaring.slice((hal - 1) * PER_HALAMAN, hal * PER_HALAMAN);
  const disaring = q.trim() !== "" || unit !== "Semua" || penanda.size > 0;

  function ubah<T>(set: (v: T) => void) {
    return (v: T) => { set(v); setHalaman(1); };
  }
  function togglePenanda(p: Penanda) {
    const s = new Set(penanda);
    if (s.has(p)) s.delete(p); else s.add(p);
    onPenanda(s);
    setHalaman(1);
  }
  function reset() {
    setQ(""); setUnit("Semua"); onPenanda(new Set<Penanda>()); setHalaman(1);
  }

  return (
    <section aria-labelledby={judulId} className="@container flex flex-col gap-3">
      <h2 id={judulId} className="sr-only">Worklist resep</h2>

      {/* Saringan */}
      <div className="flex flex-col gap-2 rounded-xl bg-white p-2.5 shadow-xs ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <Segmen
            label="Tahap resep"
            value={tahap}
            onChange={ubah(onTahap)}
            opsi={TAHAP_OPSI.map((o) => ({ ...o, n: nTahap[o.value] }))}
          />
          <div className="ml-auto flex items-center gap-1.5">
            <Select value={urut} onValueChange={(v) => setUrut(v as UrutResep)}>
              <SelectTrigger size="sm" aria-label="Urutkan" className="w-auto bg-white text-xs data-[size=sm]:h-7">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(URUT_LABEL) as UrutResep[]).map((u) => (
                  <SelectItem key={u} value={u} className="text-xs">{URUT_LABEL[u]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Segmen
              label="Tampilan"
              value={tampilan}
              onChange={setTampilan}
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
              value={q}
              onChange={(e) => { setQ(e.target.value); setHalaman(1); }}
              placeholder="Cari pasien, No. RM, No. order, obat, dokter…"
              aria-label="Cari resep"
              className="h-7 bg-white pl-8 text-xs"
            />
          </search>
          <Segmen
            label="Unit asal"
            value={unit}
            onChange={ubah(setUnit)}
            opsi={[
              { value: "Semua" as const, label: "Semua unit", n: nUnit.Semua },
              ...(Object.keys(UNIT_CFG) as UnitAsal[]).map((u) => ({ value: u, label: UNIT_CFG[u].singkat, dot: UNIT_CFG[u].dot, n: nUnit[u] ?? 0 })),
            ]}
          />
          <div role="group" aria-label="Penanda" className="flex flex-wrap items-center gap-1">
            {PENANDA_OPSI.filter(({ value }) => value !== "tanpaNomor" || nomor !== null).map(({ value, label, ikon: Ikon, aktif }) => {
              const on = penanda.has(value);
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => togglePenanda(value)}
                  className={cn(
                    SENTUH,
                    "inline-flex h-6 items-center gap-1 rounded-md px-2 text-xs font-medium ring-1 ring-inset transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    on ? aktif : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50",
                  )}
                >
                  <Ikon aria-hidden="true" className="size-3" />
                  {label}
                </button>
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
        {memuat && items.length === 0 ? "Memuat resep…" : <>{tersaring.length} resep{total > 1 && <> · halaman {hal} dari {total}</>}</>}
      </p>

      {/* Isi */}
      {memuat && items.length === 0 ? (
        <ul className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => <li key={i} className="h-56 animate-pulse rounded-xl bg-white shadow-xs ring-1 ring-slate-200 motion-reduce:animate-none" />)}
        </ul>
      ) : tampil.length === 0 ? (
        <Empty className="rounded-xl bg-white py-10 shadow-xs ring-1 ring-slate-200">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Pill aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">{disaring ? "Tidak ada resep yang cocok" : tahap === "belum" ? "Tidak ada order baru" : "Belum ada resep di tahap ini"}</EmptyTitle>
            <EmptyDescription className="text-xs">
              {disaring ? "Ubah kata kunci atau saringan." : "Resep dari IGD, rawat inap, dan rawat jalan muncul di sini otomatis."}
            </EmptyDescription>
          </EmptyHeader>
          {disaring && <Button variant="outline" size="xs" onClick={reset} className="bg-white">Bersihkan saringan</Button>}
        </Empty>
      ) : (
        <>
          {tampilan === "daftar" && (
            <div className="hidden @4xl:block">
              <TabelResep items={tampil} now={now} aksi={aksi} nomor={nomor} judulId={judulId} />
            </div>
          )}
          <ul className={cn("grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3", tampilan === "daftar" && "@4xl:hidden")}>
            {tampil.map((it) => (
              <li key={it.id}><KartuResep it={it} now={now} aksi={aksi} nomor={nomor} /></li>
            ))}
          </ul>
        </>
      )}

      {total > 1 && (
        <nav aria-label="Halaman resep" className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {(hal - 1) * PER_HALAMAN + 1}–{Math.min(hal * PER_HALAMAN, tersaring.length)} dari {tersaring.length}
          </span>
          <span className="flex items-center gap-1">
            <Button variant="outline" size="icon-xs" onClick={() => setHalaman(hal - 1)} disabled={hal <= 1} className="bg-white" aria-label="Halaman sebelumnya">
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="px-1 text-[11px] text-slate-600 tabular-nums">{hal} / {total}</span>
            <Button variant="outline" size="icon-xs" onClick={() => setHalaman(hal + 1)} disabled={hal >= total} className="bg-white" aria-label="Halaman berikutnya">
              <ChevronRight aria-hidden="true" />
            </Button>
          </span>
        </nav>
      )}
    </section>
  );
}

export type { Penanda as PenandaResepSaring };
