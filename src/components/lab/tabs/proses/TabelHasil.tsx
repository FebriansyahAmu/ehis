"use client";

// Tabel isian hasil per kategori pemeriksaan. Kolom: Parameter · Hasil (+satuan) · Nilai rujukan ·
// Sebelumnya (hasil tervalidasi terakhir pasien + delta check) · Status (flag otomatis dari rujukan &
// batas kritis). Enter = pindah ke isian berikutnya (alur ketik cepat analis). Flag ditulis sebagai
// teks + ikon, bukan warna saja; baris kritis diberi latar rose. Tabel di dalam region bergulir
// berlabel (tabIndex) agar bisa digeser dengan papan ketik di layar sempit.

import { useMemo, type KeyboardEvent } from "react";
import { ArrowDown, ArrowUp, Siren, TrendingDown, TrendingUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/ui/utils";
import { flagHasil, type FlagHasil } from "@/lib/lab/aturanHasil";
import { KATEGORI_CFG, type HasilItem, type KategoriLab } from "../../labShared";
import { kunciParameter, type NilaiSebelumnya } from "@/lib/lab/trenHasil";
import { deltaDari, terisi } from "./prosesShared";

const FLAG_UI: Record<FlagHasil, { label: string; cls: string; ikon?: typeof ArrowUp }> = {
  N: { label: "Normal", cls: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  H: { label: "Tinggi", cls: "bg-amber-50 text-amber-900 ring-amber-200", ikon: ArrowUp },
  L: { label: "Rendah", cls: "bg-sky-50 text-sky-800 ring-sky-200", ikon: ArrowDown },
  C: { label: "Kritis", cls: "bg-rose-600 text-white ring-rose-600", ikon: Siren },
};

const fmtTgl = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "2-digit" });

export function TabelHasil({
  hasil, editable, sebelumnya, invalidKey, onUbah,
}: {
  hasil: HasilItem[];
  editable: boolean;
  sebelumnya: ReadonlyMap<string, NilaiSebelumnya>;
  /** Kunci baris yang ditandai salah (mis. kosong saat disimpan). */
  invalidKey?: string | null;
  onUbah?: (key: string, nilai: string) => void;
}) {
  const grup = useMemo(() => {
    const m = new Map<KategoriLab, HasilItem[]>();
    for (const h of hasil) m.set(h.kategori, [...(m.get(h.kategori) ?? []), h]);
    return [...m.entries()];
  }, [hasil]);
  const adaSebelumnya = sebelumnya.size > 0;

  function keBerikutnya(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const semua = [...(e.currentTarget.closest("[data-tabel-hasil]")?.querySelectorAll<HTMLInputElement>("input[data-hasil-key]") ?? [])];
    const i = semua.indexOf(e.currentTarget);
    (semua[i + 1] ?? semua[i])?.focus();
    semua[i + 1]?.select();
  }

  return (
    <div data-tabel-hasil className="flex flex-col gap-3">
      {grup.map(([kat, baris]) => {
        const k = KATEGORI_CFG[kat] ?? KATEGORI_CFG["Kimia Klinik"];
        const isi = baris.filter(terisi).length;
        const idKat = `kat-${kat.replace(/\s+/g, "-").toLowerCase()}`;
        return (
          <section key={kat} aria-labelledby={idKat} className="overflow-hidden rounded-lg ring-1 ring-slate-200">
            <header className="flex items-center gap-2 bg-slate-50 px-3 py-1.5">
              <span aria-hidden="true" className={cn("size-2 rounded-full", k.dot)} />
              <h4 id={idKat} className="text-xs font-semibold text-slate-800">{kat}</h4>
              <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">{isi}/{baris.length} terisi</span>
            </header>
            <div role="region" aria-labelledby={idKat} tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600">
              <table className="w-full min-w-[34rem] text-xs">
                <thead>
                  <tr className="border-y border-slate-100 text-left text-[11px] text-muted-foreground">
                    <th scope="col" className="py-1.5 pr-2 pl-3 font-medium">Parameter</th>
                    <th scope="col" className="px-2 py-1.5 font-medium">Hasil</th>
                    <th scope="col" className="px-2 py-1.5 font-medium">Nilai rujukan</th>
                    {adaSebelumnya && <th scope="col" className="px-2 py-1.5 font-medium">Sebelumnya</th>}
                    <th scope="col" className="py-1.5 pr-3 pl-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {baris.map((h) => (
                    <BarisHasil
                      key={h.rowKey}
                      h={h}
                      editable={editable}
                      invalid={invalidKey === h.rowKey}
                      sebelum={sebelumnya.get(kunciParameter(h.kode, h.nama))}
                      tampilSebelum={adaSebelumnya}
                      onUbah={onUbah}
                      onKey={keBerikutnya}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function BarisHasil({ h, editable, invalid, sebelum, tampilSebelum, onUbah, onKey }: {
  h: HasilItem; editable: boolean; invalid: boolean; sebelum?: NilaiSebelumnya; tampilSebelum: boolean;
  onUbah?: (key: string, nilai: string) => void; onKey: (e: KeyboardEvent<HTMLInputElement>) => void;
}) {
  const key = h.rowKey;
  const flag = flagHasil(h.nilai, h);
  const f = flag ? FLAG_UI[flag] : null;
  const delta = deltaDari(h, sebelum);
  const deltaTerpicu = !!delta?.terpicu;

  return (
    <tr className={cn("transition-colors", flag === "C" ? "bg-rose-50/70" : deltaTerpicu ? "bg-amber-50/40" : "hover:bg-slate-50/60")}>
      <th scope="row" className="py-1.5 pr-2 pl-3 text-left font-normal">
        <span className="block font-medium text-slate-900">{h.nama}</span>
        {h.kode && <span className="block text-[10px] text-muted-foreground">{h.kode}</span>}
      </th>
      <td className="px-2 py-1.5">
        <span className="flex items-center gap-1.5">
          {editable ? (
            <Input
              data-hasil-key={key}
              value={h.nilai ?? ""}
              onChange={(e) => onUbah?.(key, e.target.value)}
              onKeyDown={onKey}
              inputMode="decimal"
              enterKeyHint="next"
              autoComplete="off"
              spellCheck={false}
              aria-label={`Hasil ${h.nama}${h.satuan ? ` (${h.satuan})` : ""}`}
              aria-invalid={invalid || undefined}
              placeholder="—"
              className={cn(
                "h-7 w-24 px-2 text-right text-xs font-semibold tabular-nums md:text-xs",
                flag === "C" && "border-rose-400 bg-white text-rose-800",
                (flag === "H" || flag === "L") && "border-amber-300",
              )}
            />
          ) : (
            <span className={cn("min-w-12 text-right font-semibold tabular-nums", flag === "C" ? "text-rose-700" : flag === "H" || flag === "L" ? "text-amber-800" : "text-slate-900")}>
              {h.nilai || "—"}
            </span>
          )}
          <span className="text-[11px] text-muted-foreground">{h.satuan}</span>
        </span>
      </td>
      <td className="px-2 py-1.5 text-[11px] text-slate-600 tabular-nums">{h.rujukanStr || "—"}</td>
      {tampilSebelum && (
        <td className="px-2 py-1.5">
          {sebelum ? (
            <span className="flex flex-col">
              <span className="flex items-center gap-1 tabular-nums">
                <span className="text-slate-700">{sebelum.nilai}</span>
                {deltaTerpicu && delta && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-900">
                    {delta.naik ? <TrendingUp aria-hidden="true" className="size-3" /> : <TrendingDown aria-hidden="true" className="size-3" />}
                    Δ {delta.naik ? "+" : "−"}{delta.selisih.toLocaleString("id-ID")}
                  </span>
                )}
              </span>
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {fmtTgl(sebelum.waktu)}
                {deltaTerpicu && delta && <span className="text-amber-800"> · perlu dicek ({delta.batas})</span>}
              </span>
            </span>
          ) : <span className="text-[11px] text-muted-foreground">—</span>}
        </td>
      )}
      <td className="py-1.5 pr-3 pl-2">
        {f ? (
          <span className={cn("inline-flex h-5 items-center gap-0.5 rounded-full px-1.5 text-[10px] font-semibold ring-1 ring-inset", f.cls)}>
            {f.ikon && <f.ikon aria-hidden="true" className="size-3" />}{f.label}
          </span>
        ) : (
          <span className={cn("text-[11px]", invalid ? "font-medium text-rose-700" : "text-muted-foreground")}>{invalid ? "Belum diisi" : "—"}</span>
        )}
      </td>
    </tr>
  );
}
