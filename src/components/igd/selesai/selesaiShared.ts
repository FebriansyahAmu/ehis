// Label & format bersama alur Selesaikan / Batal Selesai / Selesaikan Kembali (IGD · RI).

import type { DisposisiDTO } from "@/lib/schemas/disposisi/disposisi";

export type { DisposisiDTO };

export const waktuKeluarTercatat = ({ jenis, waktuKeluar }: DisposisiDTO, selesaiAt?: string | null): string =>
  jenis === "Meninggal" ? waktuKeluar : (selesaiAt ?? waktuKeluar);

/**
 * Tujuan Batal Selesai:
 *  · "koreksi"     — perbaiki isi rekam medis; disposisi & waktu keluar TETAP → kunci ulang langsung.
 *  · "ubah-pulang" — data kepulangan salah/berubah; waktu keluar dikosongkan → ditetapkan ulang.
 */
export type ReopenMode = "koreksi" | "ubah-pulang";

export const JENIS_DISPOSISI_LABEL: Record<DisposisiDTO["jenis"], string> = {
  Pulang: "Pulang",
  Rawat_Inap: "Rawat inap",
  Rujuk: "Dirujuk",
  APS: "Pulang atas permintaan sendiri",
  Meninggal: "Meninggal",
};

export function fmtWaktu(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Data penyelesaian yang dibagikan shell → tab Pasien Pulang (satu sumber; tab tak fetch sendiri).
 *  · `bisaKunciUlang` — dibuka untuk koreksi: tidak terkunci, waktu keluar & disposisi masih ada.
 */
export interface SelesaiInfo {
  disposisi: DisposisiDTO | null;
  locked: boolean;
  selesaiAt: string | null;
  diterimaAt: string | null;
  bisaKunciUlang: boolean;
  onRelock?: () => Promise<void>;
}
