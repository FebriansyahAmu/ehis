/**
 * Record Bus — sinkronisasi rekam medis lintas-komponen di SATU klien (header ↔ tab),
 * TANPA refresh halaman.
 *
 * Komponen yang MEMUTASI data (mis. TTVTab simpan observasi) memanggil `emitRecordChange`;
 * komponen yang MENAMPILKAN turunannya (mis. PatientHeader vitals bar) men-subscribe lewat
 * `useRecordVersion` → re-fetch saat versi naik. Keyed per **kunjungan + domain** agar pasien
 * lain / domain lain tak ikut re-render.
 *
 * Skala: in-process, satu tab browser — cukup untuk "lihat hasil aksiku sendiri tercermin di
 * header tanpa reload". Realtime LINTAS-USER/lintas-tab (SSE + Redis) DITUNDA (FLOWS §10);
 * saat ada, event SSE cukup di-pipe ke `emitRecordChange` → header & tab ikut reaktif lewat
 * jalur yang SAMA, tanpa ubah konsumen.
 *
 * Pattern: `useSyncExternalStore` (selaras store lain di src/lib/**Store.ts).
 */

import { useSyncExternalStore } from "react";
import { getVersion, subscribe, type RecordDomain } from "./perubahanRekam";

export { emitRecordChange, type RecordDomain } from "./perubahanRekam";

/**
 * Versi reaktif domain rekam medis untuk satu kunjungan. Naik tiap `emitRecordChange` →
 * pakai sebagai dependency `useEffect` (re-fetch) atau pemicu re-render langsung.
 * `enabled=false` (mis. pasien demo non-UUID, tak tersimpan DB) → selalu 0, tak subscribe.
 */
export function useRecordVersion(
  kunjunganId: string | undefined,
  domain: RecordDomain,
  enabled = true,
): number {
  const active = enabled && !!kunjunganId;
  return useSyncExternalStore(
    (cb) => (active ? subscribe(kunjunganId!, domain, cb) : () => {}),
    () => (active ? getVersion(kunjunganId!, domain) : 0),
    () => 0, // SSR snapshot (server tak punya state bus)
  );
}
