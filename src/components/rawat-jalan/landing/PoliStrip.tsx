"use client";

// Saringan poliklinik — deret tombol bergulir horizontal. Tiap poli menampilkan jumlah kunjungan
// + bilah komposisi status (menunggu · dilayani · selesai) dari status ANTREAN (bukan status
// klinis). Poli penugasan user login (SDM Assignment) didahulukan dan punya pintasan "Poli saya";
// poli lain tetap bisa dipilih agar tak ada pasien yang tersembunyi diam-diam.

import { useMemo } from "react";
import type { RJPoli } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import type { RJOrderStatus } from "@/lib/rawat-jalan/statusAntreanRJ";
import { POLI_CFG } from "../rjShared";
import type { RJItem } from "./rjLanding";
import { KomposisiStatus, SENTUH } from "./rjUi";

export type PoliPilihan = "Semua" | "saya" | RJPoli;

interface StatPoli {
  poli: RJPoli;
  total: number;
  per: Record<RJOrderStatus, number>;
  milik: boolean;
}

const URUT_BAR: RJOrderStatus[] = ["Selesai", "Dilayani", "Dipanggil", "Order_Masuk", "Belum_Hadir"];

const poliKosong = (poli: RJPoli, milik: boolean): StatPoli => ({
  poli,
  total: 0,
  per: { Belum_Hadir: 0, Order_Masuk: 0, Dipanggil: 0, Dilayani: 0, Selesai: 0, Dikembalikan_Admisi: 0 },
  milik,
});

export function cocokPoli(it: RJItem, pilih: PoliPilihan, milik: ReadonlySet<RJPoli> | null): boolean {
  if (pilih === "Semua") return true;
  if (pilih === "saya") return milik ? milik.has(it.poli) : true;
  return it.poli === pilih;
}

export function PoliStrip({
  items, value, onChange, milik,
}: {
  items: readonly RJItem[];
  value: PoliPilihan;
  onChange: (v: PoliPilihan) => void;
  /** Poli penugasan user login; null = tanpa pembatasan. */
  milik: ReadonlySet<RJPoli> | null;
}) {
  const stats = useMemo(() => {
    const m = new Map<RJPoli, StatPoli>();
    for (const it of items) {
      let s = m.get(it.poli);
      if (!s) {
        s = poliKosong(it.poli, milik?.has(it.poli) ?? false);
        m.set(it.poli, s);
      }
      s.total++;
      s.per[it.order]++;
    }
    // Poli penugasan selalu tampil walau kosong — dokter tahu poli-nya memang belum ada pasien.
    milik?.forEach((p) => {
      if (!m.has(p)) m.set(p, poliKosong(p, true));
    });
    return [...m.values()].sort((a, b) => Number(b.milik) - Number(a.milik) || b.total - a.total || POLI_CFG[a.poli].label.localeCompare(POLI_CFG[b.poli].label, "id"));
  }, [items, milik]);

  const jumlahSaya = milik ? items.filter((it) => milik.has(it.poli)).length : 0;

  return (
    <div role="group" aria-label="Saring poliklinik" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pt-0.5 pb-1.5 [scrollbar-width:thin]">
      <Pilihan aktif={value === "Semua"} onClick={() => onChange("Semua")} label="Semua poli" n={items.length} />
      {milik && <Pilihan aktif={value === "saya"} onClick={() => onChange("saya")} label="Poli saya" n={jumlahSaya} />}
      <span aria-hidden="true" className="mx-0.5 my-1 w-px shrink-0 bg-slate-200" />
      {stats.map((s) => (
        <button
          key={s.poli}
          type="button"
          aria-pressed={value === s.poli}
          onClick={() => onChange(value === s.poli ? (milik ? "saya" : "Semua") : s.poli)}
          className={cn(
            SENTUH,
            "flex w-40 shrink-0 flex-col gap-1.5 rounded-lg bg-white px-2.5 py-2 text-left shadow-xs ring-1 ring-transparent transition-colors outline-none ring-inset",
            "hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring",
            value === s.poli && "bg-sky-50 ring-sky-300 hover:bg-sky-50",
          )}
        >
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", POLI_CFG[s.poli].dot)} />
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-800">{POLI_CFG[s.poli].label}</span>
            <span className="text-xs font-semibold text-slate-900 tabular-nums">{s.total}</span>
          </span>
          <KomposisiStatus tebal="h-1" seg={URUT_BAR.map((st) => ({ status: st, n: s.per[st] }))} />
          <span className="truncate text-[10px] text-slate-500 tabular-nums">
            {s.total === 0
              ? "Belum ada pasien"
              : <>{s.per.Order_Masuk + s.per.Dipanggil} tunggu · {s.per.Dilayani} dilayani · {s.per.Selesai} selesai</>}
          </span>
          {s.milik && <span className="sr-only">(poli penugasan Anda)</span>}
        </button>
      ))}
    </div>
  );
}

function Pilihan({ aktif, onClick, label, n }: { aktif: boolean; onClick: () => void; label: string; n: number }) {
  return (
    <button
      type="button"
      aria-pressed={aktif}
      onClick={onClick}
      className={cn(
        SENTUH,
        "flex shrink-0 flex-col justify-center rounded-lg px-3 py-2 text-left shadow-xs ring-1 ring-transparent transition-colors outline-none ring-inset",
        "focus-visible:ring-2 focus-visible:ring-ring",
        aktif ? "bg-sky-700 text-white" : "bg-white text-slate-700 hover:bg-slate-50",
      )}
    >
      <span className="text-xs font-medium whitespace-nowrap">{label}</span>
      <span className={cn("text-[10px] tabular-nums", aktif ? "text-sky-100" : "text-slate-500")}>{n} pasien</span>
    </button>
  );
}
