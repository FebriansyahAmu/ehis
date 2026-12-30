"use client";

// Primitif tampilan kecil landing IGD: lencana level triase (titik + label, tak hanya warna) dan
// bilah komposisi triase bertumpuk. Fokus memakai token --ui-ring dari data-accent pembungkus.

import { cn } from "@/lib/ui/utils";
import { TRIASE_CFG, URUTAN_TRIASE, kunciTriase, type KunciTriase, type TriaseKode } from "./igdLanding";

/** Lencana triase: P1 berdenyut halus (dimatikan bila pengguna minta gerak dikurangi). */
export function TriaseLencana({ triase, ringkas = false, className }: { triase: TriaseKode | null; ringkas?: boolean; className?: string }) {
  const k = kunciTriase(triase);
  const c = TRIASE_CFG[k];
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center gap-1 rounded-md px-1.5 text-[10px] font-semibold whitespace-nowrap", c.badge, className)}>
      <span aria-hidden="true" className="relative flex size-1.5">
        {k === "P1" && <span className="absolute inline-flex size-full animate-ping rounded-full bg-rose-500 opacity-60 motion-reduce:hidden" />}
        <span className={cn("relative inline-flex size-1.5 rounded-full", k === "P4" ? "bg-white" : c.dot)} />
      </span>
      {c.label}
      {!ringkas && c.warna && <span className="font-normal opacity-80">· {c.warna}</span>}
    </span>
  );
}

export const LencanaBelumDiadmisi = () => (
  <span
    title="Pasien sudah di ruang rawat. Selesaikan kunjungan IGD dengan pilihan Rawat inap supaya bisa diadmisi."
    className="inline-flex h-5 shrink-0 items-center rounded-md bg-amber-100 px-1.5 text-[10px] font-semibold whitespace-nowrap text-amber-900"
  >
    Belum diadmisi
  </span>
);

/** Bilah komposisi per level triase — celah 2 px antarsegmen; nama aksesibel merangkum isinya. */
export function KomposisiTriase({ n, className, tebal = "h-1.5" }: { n: Record<KunciTriase, number>; className?: string; tebal?: string }) {
  const isi = URUTAN_TRIASE.filter((k) => n[k] > 0);
  const total = isi.reduce((a, k) => a + n[k], 0);
  const ringkas = isi.map((k) => `${TRIASE_CFG[k].label} ${n[k]}`).join(", ");
  return (
    <div
      role="img"
      aria-label={total === 0 ? "Belum ada pasien" : `Komposisi triase ${total} pasien: ${ringkas}`}
      className={cn("flex w-full gap-0.5 overflow-hidden rounded-full bg-slate-100", tebal, className)}
    >
      {isi.map((k) => (
        <span
          key={k}
          className={cn("h-full transition-[flex-grow] duration-500 first:rounded-l-full last:rounded-r-full motion-reduce:transition-none", TRIASE_CFG[k].bar)}
          style={{ flexGrow: n[k], flexBasis: 0 }}
        />
      ))}
    </div>
  );
}
