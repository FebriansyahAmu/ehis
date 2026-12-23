"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type TriggerVariant = "default" | "filled";

/**
 * Kelas trigger picker. `default` = kartu putih border tipis (modal terang);
 * `filled` = field abu-abu h-10 rounded-xl (selaras form SEP `sInp`/`sSel`).
 * Dipisah per-state agar tidak ada utility yang bentrok (cn proyek = join saja).
 */
export function triggerClasses(variant: TriggerVariant, open: boolean, invalid = false): string {
  if (variant === "filled") {
    return cn(
      "flex h-10 w-full items-center gap-2 rounded-xl px-3 text-[13px] outline-none transition",
      open
        ? "border border-sky-400 bg-white ring-2 ring-sky-100"
        : invalid
          ? "border border-transparent bg-rose-50 hover:bg-rose-100"
          : "border border-transparent bg-slate-100 hover:bg-slate-200/70",
    );
  }
  return cn(
    "flex w-full items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs outline-none transition",
    open
      ? "border-sky-400 ring-2 ring-sky-100"
      : invalid
        ? "border-rose-300 hover:border-rose-400"
        : "border-slate-200 hover:border-slate-300",
  );
}

export function tampilkanOpsi(daftar: HTMLElement | null, indeks: number): void {
  daftar?.querySelector(`[data-idx="${indeks}"]`)?.scrollIntoView({ block: "nearest" });
}

export function fokuskanPanel(e: Event): void {
  e.preventDefault();
  (e.currentTarget as HTMLElement).focus({ preventScroll: true });
}

/**
 * Popover mengambang via portal + `position: fixed` agar tidak ter-clip oleh
 * kontainer ber-`overflow` (mis. body modal). Menangani positioning + flip,
 * reposisi saat scroll/resize, outside-click, dan Escape.
 *
 * @param popW  lebar popover (px). Diabaikan bila `matchWidth` true.
 * @param popH  perkiraan tinggi popover (px) untuk keputusan flip ke atas.
 * @param opts.matchWidth  samakan lebar popover dengan lebar trigger (untuk Select).
 * @param opts.align  `start` (default) = tepi kiri popover sejajar trigger; `end` = tepi kanan
 *                    sejajar trigger (untuk menu kebab di ujung kanan baris).
 */
export function usePopover(
  popW: number, popH: number, opts?: { matchWidth?: boolean; align?: "start" | "end" },
) {
  const matchWidth = opts?.matchWidth ?? false;
  const align = opts?.align ?? "start";
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const [width, setWidth] = useState(popW);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  // Portal butuh `document` (client-only) → tandai mounted sekali. Set-on-mount disengaja.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const w = matchWidth ? r.width : popW;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = align === "end" ? r.right - w : r.left;
    if (left + w > vw - 8) left = vw - 8 - w;
    if (left < 8) left = 8;
    // Tinggi AKTUAL popover bila sudah ter-render (else estimasi popH). Pakai tinggi nyata agar
    // flip-up menempel tepat di atas trigger — bukan melayang sejauh estimasi (bug "di tengah modal").
    const h = popRef.current?.offsetHeight || popH;
    let top = r.bottom + 6;
    if (top + h > vh - 8 && r.top - h - 6 > 8) top = r.top - h - 6; // flip up: bawah popover di atas trigger
    setCoords({ top, left });
    setWidth(w);
  }, [popW, popH, matchWidth, align]);

  useLayoutEffect(() => {
    if (!open) return;
    // Pass-1: posisi awal (popover belum ter-render → pakai estimasi popH).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    place();
    // Pass-2 (rAF): popover sudah ter-render → reposisi pakai tinggi aktual. ResizeObserver
    // menjaga posisi tetap akurat saat tinggi berubah (mis. filter pencarian mempersempit daftar).
    let ro: ResizeObserver | null = null;
    const raf = requestAnimationFrame(() => {
      place();
      if (popRef.current && typeof ResizeObserver !== "undefined") {
        ro = new ResizeObserver(() => place());
        ro.observe(popRef.current);
      }
    });
    const on = () => place();
    window.addEventListener("scroll", on, true);
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("scroll", on, true);
      window.removeEventListener("resize", on);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { open, setOpen, mounted, coords, width, triggerRef, popRef };
}
