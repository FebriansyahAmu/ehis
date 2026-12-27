import { useCallback, useEffect, useRef, type FocusEvent, type KeyboardEvent, type PointerEvent } from "react";

const SEL = "[data-kolom]";
const TERSOROT = "data-sorot";

const kolomDari = (sel: HTMLElement): number => Number(sel.dataset.kolom);
const isiBaris = (baris: Element | null): HTMLElement[] => (baris ? [...baris.querySelectorAll<HTMLElement>(SEL)] : []);

function tetanggaSamping(sel: HTMLElement, arah: 1 | -1): HTMLElement | undefined {
  const isi = isiBaris(sel.closest("tr"));
  return isi[isi.indexOf(sel) + arah];
}

function tetanggaTegak(tabel: HTMLTableElement, sel: HTMLElement, arah: 1 | -1): HTMLElement | undefined {
  const baris = [...tabel.rows];
  const kolom = kolomDari(sel);
  for (let i = baris.indexOf(sel.closest("tr") as HTMLTableRowElement) + arah; i >= 0 && i < baris.length; i += arah) {
    const tujuan = baris[i].querySelector<HTMLElement>(`[data-kolom="${kolom}"]`);
    if (tujuan) return tujuan;
  }
  return undefined;
}

function tujuanTombol(tabel: HTMLTableElement, sel: HTMLElement, e: KeyboardEvent): HTMLElement | undefined {
  switch (e.key) {
    case "ArrowRight":
      return tetanggaSamping(sel, 1);
    case "ArrowLeft":
      return tetanggaSamping(sel, -1);
    case "ArrowDown":
      return tetanggaTegak(tabel, sel, 1);
    case "ArrowUp":
      return tetanggaTegak(tabel, sel, -1);
    case "Home":
      return e.ctrlKey ? isiBaris(tabel)[0] : isiBaris(sel.closest("tr"))[0];
    case "End":
      return (e.ctrlKey ? isiBaris(tabel) : isiBaris(sel.closest("tr"))).at(-1);
    default:
      return undefined;
  }
}

export function useNavigasiSel() {
  const tabel = useRef<HTMLTableElement>(null);
  const tersorot = useRef<string | null>(null);

  useEffect(() => {
    const isi = tabel.current;
    if (!isi || isi.querySelector(`${SEL}[tabindex="0"]`)) return;
    isi.querySelector<HTMLElement>(SEL)?.setAttribute("tabindex", "0");
  });

  const sorot = useCallback((kolom: string | null) => {
    if (kolom === tersorot.current) return;
    tersorot.current = kolom;
    tabel.current?.querySelectorAll(`col[${TERSOROT}]`).forEach((col) => col.removeAttribute(TERSOROT));
    if (kolom) tabel.current?.querySelector(`col[data-ruang="${kolom}"]`)?.setAttribute(TERSOROT, "");
  }, []);

  const kolomSasaran = (sasaran: EventTarget) =>
    sasaran instanceof Element ? (sasaran.closest<HTMLElement>("[data-ruang]")?.dataset.ruang ?? null) : null;

  return {
    ref: tabel,
    onKeyDown: (e: KeyboardEvent<HTMLTableElement>) => {
      const sel = e.target instanceof HTMLElement ? e.target : null;
      if (!sel?.matches(SEL) || e.altKey || e.metaKey || e.shiftKey) return;
      const tujuan = tujuanTombol(e.currentTarget, sel, e);
      if (!tujuan || tujuan === sel) return;
      e.preventDefault();
      tujuan.focus();
    },
    onFocus: (e: FocusEvent<HTMLTableElement>) => {
      if (!e.target.matches(SEL)) return;
      e.currentTarget.querySelectorAll(`${SEL}[tabindex="0"]`).forEach((sel) => sel.setAttribute("tabindex", "-1"));
      e.target.setAttribute("tabindex", "0");
      sorot(kolomSasaran(e.target));
    },
    onPointerOver: (e: PointerEvent<HTMLTableElement>) => sorot(kolomSasaran(e.target)),
    onPointerLeave: () => sorot(null),
  };
}
