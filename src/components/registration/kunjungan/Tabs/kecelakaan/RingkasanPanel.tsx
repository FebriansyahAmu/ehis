"use client";

// Kolom samping: penjamin kecelakaan (diturunkan dari jenis/lingkup/kendaraan — sama dengan
// server) + kelengkapan isian per jenis. Tiap butir yang belum lengkap = tombol yang memindahkan
// fokus ke isiannya (bukan sekadar daftar), sehingga petugas tahu persis apa yang kurang.

import { Check, Circle, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { KARTU, Meter } from "@/components/bpjs/shared/vclaimUi";
import { cn } from "@/lib/ui/utils";
import { LAKA_LABEL, PENJAMIN_LABEL, deriveLaka, type KecelakaanDraft } from "./kecelakaanTypes";

interface Butir {
  label: string;
  ok: boolean;
  target: string;
}

export function butirKelengkapan(d: KecelakaanDraft, b: string): Butir[] {
  const umum: Butir[] = [
    { label: "Tanggal & jam kejadian", ok: !!d.tanggal && !!d.waktu, target: d.tanggal ? `${b}-waktu` : `${b}-tanggal` },
    { label: "Lokasi kejadian", ok: !!d.lokasi.trim(), target: `${b}-lokasi` },
    { label: "Kronologi", ok: d.kronologi.trim().length >= 20, target: `${b}-kronologi` },
  ];
  if (d.jenis === "kll") {
    return [
      ...umum,
      {
        label: "Laporan polisi (atau kronologi)",
        ok: (d.statusLP === "ada" && !!d.noLapPol.trim()) || (d.statusLP !== "ada" && d.kronologi.trim().length >= 20),
        target: d.statusLP === "ada" ? `${b}-nolp` : `${b}-statuslp`,
      },
      { label: "Mekanisme cedera", ok: !!d.mekanismeTrauma, target: `${b}-mekanisme` },
      { label: "Kendaraan terlibat", ok: d.kendaraan.length > 0, target: `${b}-kend` },
    ];
  }
  if (d.jenis === "kerja") {
    return [
      ...umum,
      { label: "Nama perusahaan", ok: !!d.namaPerusahaan.trim(), target: `${b}-prsh-nama` },
      { label: "NPP & No. KPJ", ok: !!d.npp.trim() && !!d.noKpj.trim(), target: d.npp.trim() ? `${b}-kpj` : `${b}-npp` },
      { label: "Lingkup kejadian", ok: !!d.lingkupKerja, target: `${b}-lingkup-pilih` },
      { label: "Mekanisme kecelakaan", ok: !!d.mekanismeTrauma, target: `${b}-mekanisme` },
      { label: "Laporan tahap I terkirim", ok: d.statusLaporanKk === "terkirim", target: `${b}-statuskk1` },
    ];
  }
  return [...umum, { label: "Kategori kecelakaan", ok: !!d.mekanismeTrauma, target: `${b}-kategori-pilih` }];
}

/** Fokus ke isian: input/tombol langsung; grup radio → opsi terpilih/pertama; judul kartu → kontrol pertama. */
function fokusKe(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const fokusabel = "input:not([disabled]), textarea:not([disabled]), button:not([disabled]), [role=radio]";
  let target: HTMLElement | null = null;
  if (el.matches("input, textarea, button")) target = el;
  else if (el.tagName === "FIELDSET") {
    target = el.querySelector<HTMLElement>("[role=radio][data-state=checked]") ?? el.querySelector<HTMLElement>("[role=radio]");
  } else target = el.closest<HTMLElement>("[data-slot=card]")?.querySelector<HTMLElement>(fokusabel) ?? null;
  target?.focus({ preventScroll: true });
  (target ?? el).scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

export function RingkasanPanel({ draft, idDasar, penjaminKunjungan }: { draft: KecelakaanDraft; idDasar: string; penjaminKunjungan: string }) {
  const laka = deriveLaka(draft.jenis, draft.lingkupKerja, draft.kendaraan.length);
  const butir = butirKelengkapan(draft, idDasar);
  const lengkap = butir.filter((x) => x.ok).length;
  const nada = draft.jenis === "kll" || laka.lakaLantas === "KLL_KK" ? "amber" : draft.jenis === "kerja" ? "emerald" : "slate";

  return (
    <Card className={cn(KARTU, "gap-3 rounded-xl p-4 shadow-xs")}>
      <div
        className={cn(
          "flex items-start gap-2.5 rounded-lg px-3 py-2.5 ring-1 ring-inset",
          nada === "amber" ? "bg-amber-50 ring-amber-200" : nada === "emerald" ? "bg-emerald-50 ring-emerald-200" : "bg-slate-50 ring-slate-200",
        )}
      >
        <ShieldCheck
          aria-hidden="true"
          className={cn("mt-0.5 size-4 shrink-0", nada === "amber" ? "text-amber-700" : nada === "emerald" ? "text-emerald-700" : "text-slate-500")}
        />
        <div className="min-w-0">
          <p className="text-[11px] text-slate-600">Penjamin kecelakaan</p>
          <p className="text-sm font-semibold text-slate-900">
            {laka.penjamin ? PENJAMIN_LABEL[laka.penjamin] : `Mengikuti penjamin kunjungan (${penjaminKunjungan || "Umum"})`}
          </p>
          <p className="text-[11px] text-slate-600">{LAKA_LABEL[laka.lakaLantas]}</p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Kelengkapan</h3>
          <span className="text-xs text-muted-foreground tabular-nums">
            {lengkap}/{butir.length}
          </span>
        </div>
        <Meter value={lengkap} max={butir.length} tone={lengkap === butir.length ? "emerald" : "amber"} label="Kelengkapan data kecelakaan" />
      </div>

      <ul className="flex flex-col gap-0.5">
        {butir.map((x) => (
          <li key={x.label}>
            {x.ok ? (
              <p className="flex items-center gap-2 px-1.5 py-1 text-xs text-slate-600">
                <Check aria-hidden="true" className="size-3.5 shrink-0 text-emerald-600" />
                {x.label}
                <span className="sr-only"> — lengkap</span>
              </p>
            ) : (
              <button
                type="button"
                onClick={() => fokusKe(x.target)}
                className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs font-medium text-slate-900 outline-none hover:bg-amber-50 focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <Circle aria-hidden="true" className="size-3.5 shrink-0 text-amber-500" />
                <span className="min-w-0 flex-1">{x.label}</span>
                <span className="text-[11px] font-normal text-amber-800">Isi</span>
                <span className="sr-only"> — belum lengkap, pindah ke isian</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
