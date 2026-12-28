export const KOLOM_LAPANG = 6;

export const KOLOM_LENGKET =
  "sticky left-0 border-r border-b border-slate-200 [@container_scroll-state(scrollable:left)]:shadow-[6px_0_10px_-6px_rgb(15_23_42/0.18)]";

const UKURAN_PADAT =
  "[--lebar-kolom:4.5rem] [--tinggi-kepala:7rem] [--tinggi-lengket:9.25rem] [--tinggi-ruang:5.5rem] [--tinggi-unit:1.5rem]";
const UKURAN_LAPANG =
  "[--lebar-kolom:clamp(4.5rem,min(16cqi,(100cqi_-_var(--lebar-nama)_-_1.25rem)_/_var(--jumlah-kolom)),13rem)] [--tinggi-kepala:5rem] [--tinggi-lengket:7.25rem] [--tinggi-ruang:3.5rem] [--tinggi-unit:1.5rem]";

export const ukuranMatriks = (lapang: boolean): string => (lapang ? UKURAN_LAPANG : UKURAN_PADAT);
