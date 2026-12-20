"use client";

// Bagian "Tabel kriteria triase" — matrix protokol master Triase IGD (parameter × level), SAMA dengan
// TriaseTab rekam medis: perawat mencentang temuan observasi; snapshot sel + protokol tersimpan
// bersama pengkajian. Ganti protokol → centang lama dikosongkan (matrix berbeda).
//   Wadah lebar  → tabel: kolom pertama lengket, kepala level berwarna + waktu respons, sel = chip
//                  centang berwarna level.
//   Wadah sempit → kartu per parameter: baris level (titik warna) + chip centang membungkus.
// Di atas tabel: ringkasan centang (level terberat + chip yang bisa dilepas). Opsional — boleh
// dilewati; protokol gagal dimuat tidak memblokir simpan.
// Komponen shadcn: Select · Button · Skeleton.

import { useMemo } from "react";
import { Check, ClipboardList, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { TriaseLevelDTO, TriaseRecordDTO } from "@/lib/schemas/triaseProtocol";
import { cn } from "@/lib/ui/utils";
import { KepalaBagian, type SeksiProps } from "./SeksiTriase";
import { kunciKriteria, type KriteriaTerpilih } from "./triaseForm";

interface Nada { kepala: string; titik: string; pilih: string; kotak: string; lembut: string }

// tone master (TriaseLevelTone) → kelas. "violet" dipetakan ke slate (palet tanpa ungu).
const NADA: Record<string, Nada> = {
  "red-dark": { kepala: "bg-red-700 text-white", titik: "bg-red-700", pilih: "bg-red-50 text-red-950 ring-red-300", kotak: "bg-red-700 text-white ring-red-700", lembut: "bg-red-50 text-red-900 ring-red-200" },
  rose: { kepala: "bg-rose-600 text-white", titik: "bg-rose-600", pilih: "bg-rose-50 text-rose-950 ring-rose-300", kotak: "bg-rose-600 text-white ring-rose-600", lembut: "bg-rose-50 text-rose-900 ring-rose-200" },
  amber: { kepala: "bg-amber-400 text-amber-950", titik: "bg-amber-500", pilih: "bg-amber-50 text-amber-950 ring-amber-300", kotak: "bg-amber-500 text-white ring-amber-500", lembut: "bg-amber-50 text-amber-900 ring-amber-200" },
  emerald: { kepala: "bg-emerald-600 text-white", titik: "bg-emerald-600", pilih: "bg-emerald-50 text-emerald-950 ring-emerald-300", kotak: "bg-emerald-600 text-white ring-emerald-600", lembut: "bg-emerald-50 text-emerald-900 ring-emerald-200" },
  sky: { kepala: "bg-sky-600 text-white", titik: "bg-sky-600", pilih: "bg-sky-50 text-sky-950 ring-sky-300", kotak: "bg-sky-600 text-white ring-sky-600", lembut: "bg-sky-50 text-sky-900 ring-sky-200" },
  slate: { kepala: "bg-slate-700 text-white", titik: "bg-slate-700", pilih: "bg-slate-100 text-slate-900 ring-slate-400", kotak: "bg-slate-700 text-white ring-slate-700", lembut: "bg-slate-100 text-slate-800 ring-slate-300" },
};
const nada = (tone: string): Nada => NADA[tone] ?? NADA.slate;

/** Level paling gawat (prioritas terkecil) di antara kriteria tercentang. */
export function levelTerberat(p: TriaseRecordDTO | null, sel: readonly KriteriaTerpilih[]): TriaseLevelDTO | null {
  if (!p || sel.length === 0) return null;
  const kode = new Set(sel.map((c) => c.levelKode));
  return [...p.levels].filter((l) => kode.has(l.kode)).sort((a, b) => a.prioritas - b.prioritas)[0] ?? null;
}

function ChipKriteria({
  c, checked, onToggle, n, disabled, penuh,
}: {
  c: KriteriaTerpilih;
  checked: boolean;
  onToggle: () => void;
  n: Nada;
  disabled?: boolean;
  penuh?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-1.5 rounded-md px-1.5 py-1 text-left text-[11px] leading-snug ring-1 ring-inset transition-colors",
        "has-focus-visible:ring-2 has-focus-visible:ring-ring",
        penuh ? "w-full" : "max-w-full",
        checked ? cn(n.pilih, "font-medium") : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <input type="checkbox" className="sr-only" checked={checked} onChange={onToggle} disabled={disabled} />
      <span
        aria-hidden="true"
        className={cn(
          "mt-px flex size-3.5 shrink-0 items-center justify-center rounded-[4px] ring-1 ring-inset transition-colors",
          checked ? n.kotak : "bg-white ring-slate-300",
        )}
      >
        {checked && <Check className="size-2.5" strokeWidth={3} />}
      </span>
      <span className="min-w-0">
        <span className="sr-only">{c.parameterLabel} · {c.levelLabel}: </span>
        {c.nilai}
      </span>
    </label>
  );
}

export function KriteriaTriase({
  f, set, disabled, lengkap, protokol, memuat, galat, onUlang,
}: SeksiProps & {
  lengkap: boolean;
  protokol: TriaseRecordDTO[] | null;
  memuat: boolean;
  galat: string | null;
  onUlang: () => void;
}) {
  const aktif = useMemo(() => protokol?.find((p) => p.id === f.protocolId) ?? null, [protokol, f.protocolId]);
  const terpilih = useMemo(() => new Set(f.selectedCriteria.map(kunciKriteria)), [f.selectedCriteria]);
  const terberat = levelTerberat(aktif, f.selectedCriteria);
  const nadaLevel = useMemo(() => new Map((aktif?.levels ?? []).map((l) => [l.kode, nada(l.tone)])), [aktif]);

  /** Urutan kirim = urutan matrix (baris parameter → kolom level → butir) agar cetakan rapi. */
  function urut(list: KriteriaTerpilih[]): KriteriaTerpilih[] {
    if (!aktif) return list;
    const ip = new Map(aktif.parameters.map((p, i) => [p.kode, i]));
    const il = new Map(aktif.levels.map((l, i) => [l.kode, i]));
    const ib = (c: KriteriaTerpilih) => aktif.parameters.find((p) => p.kode === c.parameterKode)?.values[c.levelKode]?.indexOf(c.nilai) ?? 0;
    return [...list].sort(
      (a, b) => (ip.get(a.parameterKode) ?? 0) - (ip.get(b.parameterKode) ?? 0) || (il.get(a.levelKode) ?? 0) - (il.get(b.levelKode) ?? 0) || ib(a) - ib(b),
    );
  }

  function toggle(c: KriteriaTerpilih) {
    const k = kunciKriteria(c);
    set("selectedCriteria", terpilih.has(k) ? f.selectedCriteria.filter((x) => kunciKriteria(x) !== k) : urut([...f.selectedCriteria, c]));
  }

  function gantiProtokol(id: string) {
    const p = protokol?.find((x) => x.id === id);
    if (!p || p.id === f.protocolId) return;
    set("protocolId", p.id);
    set("protocolKode", p.kode);
    set("protocolNama", p.nama);
    set("selectedCriteria", []);
  }

  const sel = (paramKode: string, paramLabel: string, l: TriaseLevelDTO, nilai: string): KriteriaTerpilih => ({
    parameterKode: paramKode, parameterLabel: paramLabel, levelKode: l.kode, levelLabel: l.label, nilai,
  });

  return (
    <section id="bagian-kriteria" aria-labelledby="bagian-kriteria-judul" className="scroll-mt-3">
      <KepalaBagian
        id="kriteria"
        no={4}
        judul="Tabel kriteria triase"
        ket="Centang temuan observasi yang sesuai — opsional, tersimpan bersama pengkajian"
        lengkap={lengkap}
      />

      {memuat ? (
        <Skeleton className="h-40 rounded-xl" aria-label="Memuat protokol triase" />
      ) : galat ? (
        <p className="flex flex-wrap items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
          Protokol triase gagal dimuat — kriteria bisa dilewati. {galat}
          <Button type="button" variant="outline" size="xs" onClick={onUlang} className="bg-white">Coba lagi</Button>
        </p>
      ) : !protokol || protokol.length === 0 || !aktif ? (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
          Belum ada protokol triase aktif di master Triase IGD — bagian ini dapat dilewati.
        </p>
      ) : (
        <>
          {/* Alat: protokol · jumlah · kosongkan */}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {protokol.length > 1 ? (
              <Select value={aktif.id} onValueChange={gantiProtokol} disabled={disabled}>
                <SelectTrigger size="sm" aria-label="Protokol triase" className="w-auto min-w-52 bg-white text-xs data-[size=sm]:h-7">
                  <ClipboardList aria-hidden="true" className="size-3.5 text-slate-500" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[60]">
                  {protokol.map((p) => (
                    <SelectItem key={p.id} value={p.id} className="text-xs">
                      {p.nama}{p.isDefault ? " (bawaan)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <span className="inline-flex h-7 items-center gap-1.5 rounded-md bg-slate-50 px-2 text-xs text-slate-700 ring-1 ring-slate-200 ring-inset">
                <ClipboardList aria-hidden="true" className="size-3.5 text-slate-500" /> {aktif.nama}
              </span>
            )}
            <span role="status" className="text-[11px] text-slate-500 tabular-nums">
              {f.selectedCriteria.length > 0 ? `${f.selectedCriteria.length} kriteria dicentang` : "Belum ada kriteria dicentang"}
            </span>
            {f.selectedCriteria.length > 0 && !disabled && (
              <Button type="button" variant="ghost" size="xs" onClick={() => set("selectedCriteria", [])} className="ml-auto text-slate-600">
                Kosongkan
              </Button>
            )}
          </div>

          {/* Ringkasan centang */}
          {f.selectedCriteria.length > 0 && (
            <div className="mb-2.5 flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-50 p-2">
              {terberat && (
                <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[11px] font-semibold ring-1 ring-inset", nada(terberat.tone).lembut)}>
                  <span aria-hidden="true" className={cn("size-2 rounded-full", nada(terberat.tone).titik)} />
                  Terberat: {terberat.label}
                  {terberat.responsTime && <span className="font-normal">· respons {terberat.responsTime}</span>}
                </span>
              )}
              {f.selectedCriteria.map((c) => (
                <button
                  key={kunciKriteria(c)}
                  type="button"
                  onClick={() => toggle(c)}
                  disabled={disabled}
                  className="inline-flex h-6 max-w-full items-center gap-1.5 rounded-full bg-white pr-1.5 pl-2 text-[11px] text-slate-700 ring-1 ring-slate-200 ring-inset transition-colors outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", (nadaLevel.get(c.levelKode) ?? NADA.slate).titik)} />
                  <span className="truncate">
                    <span className="text-slate-500">{c.parameterLabel}:</span> {c.nilai}
                  </span>
                  <X aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
                  <span className="sr-only">— lepas centang</span>
                </button>
              ))}
            </div>
          )}

          {/* Wadah lebar: tabel */}
          <div
            role="region"
            aria-label={`Tabel kriteria ${aktif.nama}`}
            tabIndex={0}
            className="hidden overflow-x-auto rounded-xl ring-1 ring-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-ring @3xl:block"
          >
            <table className="w-full min-w-176 border-separate border-spacing-0 text-xs">
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 z-10 w-28 bg-slate-50 px-3 py-2 text-left text-[11px] font-semibold text-slate-600">
                    Pemeriksaan
                  </th>
                  {aktif.levels.map((l) => (
                    <th key={l.kode} scope="col" className={cn("px-2 py-1.5 text-center", nada(l.tone).kepala)}>
                      <span className="block text-[11px] font-semibold">{l.label}</span>
                      {l.responsTime && <span className="block text-[10px] font-medium opacity-85">{l.responsTime}</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {aktif.parameters.map((p) => {
                  const levelBaris = aktif.levels.filter((l) => (p.values[l.kode] ?? []).some((v) => terpilih.has(kunciKriteria(sel(p.kode, p.label, l, v)))));
                  return (
                    <tr key={p.kode} className="align-top">
                      <th scope="row" className="sticky left-0 z-10 border-t border-slate-100 bg-white px-3 py-2 text-left text-[11px] font-semibold text-slate-700">
                        <span className="flex items-start gap-1.5">
                          <span className="min-w-0">
                            {p.label}
                            {p.satuan && <span className="block font-normal text-slate-400">{p.satuan}</span>}
                          </span>
                          {levelBaris.length > 0 && (
                            <span aria-hidden="true" className={cn("mt-1 size-1.5 shrink-0 rounded-full", nada(levelBaris[0].tone).titik)} />
                          )}
                        </span>
                      </th>
                      {aktif.levels.map((l) => {
                        const items = p.values[l.kode] ?? [];
                        return (
                          <td key={l.kode} className="border-t border-l border-slate-100 p-1.5">
                            {items.length === 0 ? (
                              <span className="block py-1 text-center text-slate-300">—<span className="sr-only">tidak berlaku</span></span>
                            ) : (
                              <ul className="flex flex-col gap-1">
                                {items.map((v) => {
                                  const c = sel(p.kode, p.label, l, v);
                                  return (
                                    <li key={v}>
                                      <ChipKriteria c={c} checked={terpilih.has(kunciKriteria(c))} onToggle={() => toggle(c)} n={nada(l.tone)} disabled={disabled} penuh />
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Wadah sempit: kartu per parameter */}
          <ul className="flex flex-col gap-2 @3xl:hidden">
            {aktif.parameters.map((p) => {
              const levels = aktif.levels.filter((l) => (p.values[l.kode] ?? []).length > 0);
              if (levels.length === 0) return null;
              return (
                <li key={p.kode} className="rounded-xl bg-white p-2.5 ring-1 ring-slate-200">
                  <p className="text-xs font-semibold text-slate-800">
                    {p.label}
                    {p.satuan && <span className="ml-1 font-normal text-slate-400">({p.satuan})</span>}
                  </p>
                  <div className="mt-1.5 flex flex-col gap-1.5">
                    {levels.map((l) => (
                      <div key={l.kode} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-2">
                        <span className="flex items-center gap-1.5 pt-1 text-[11px] font-medium text-slate-600">
                          <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", nada(l.tone).titik)} />
                          <span className="truncate">{l.label}</span>
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {(p.values[l.kode] ?? []).map((v) => {
                            const c = sel(p.kode, p.label, l, v);
                            return <ChipKriteria key={v} c={c} checked={terpilih.has(kunciKriteria(c))} onToggle={() => toggle(c)} n={nada(l.tone)} disabled={disabled} />;
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
