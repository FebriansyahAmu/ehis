"use client";

// Hook konsistensi Rujukan ⇄ SEP untuk tab Surat Rujukan (gerbang B). Membaca rujukan + SEP
// terbaru kunjungan (getKunjungan) + diagnosa klinis terkini (getDiagnosaUtama), lalu menyediakan
// `link()` yang meng-upsert bpjs.Rujukan + menyinkronkan SEP.diagAwal. Sumber kebenaran = server;
// tab TIDAK menyimpan store tandingan (hindari drift). Galat muat ditampilkan (dulu ditelan diam).

import { useCallback, useEffect, useState } from "react";
import { getKunjungan, getDiagnosaUtama, linkKunjunganRujukan } from "@/lib/api/kunjungan";
import type { RujukanDTO, SepDTO, LinkRujukanInput } from "@/lib/schemas/kunjungan";
import { pesanGalat } from "@/components/shared/GalatMuat";

/** Payload tautan rujukan (subset RujukanInput) — dipakai sub-panel Rujukan Masuk / Kontrol. */
export interface RujukanLinkPayload {
  sumber: "RujukanMasuk" | "KontrolPascaRanap" | "RujukanIGD";
  asalRujukan: "Faskes1" | "Faskes2";
  noRujukan: string;
  tglRujukan?: string;
  ppkRujukan?: string;
  diagnosaKode?: string;
  diagnosaNama?: string;
  poliTujuan?: string;
  noSepAsal?: string;
}

export interface DxRef { kode: string | null; nama: string | null }

export interface RujukanLinkState {
  /** Muat pertama belum selesai. */
  loading: boolean;
  rujukan: RujukanDTO | null;
  sep: SepDTO | null;
  primaryDx: DxRef;
  /** Galat memuat status (data terakhir tetap ditampilkan). */
  galatMuat: string | null;
  /** Simpan tautan + sinkronkan SEP. Gagal → melempar Error berisi pesan siap tampil. */
  link: (payload: RujukanLinkPayload) => Promise<void>;
  refetch: () => void;
}

export function useRujukanLink(kunjunganId: string, enabled: boolean): RujukanLinkState {
  const [loading, setLoading]     = useState(enabled);
  const [rujukan, setRujukan]     = useState<RujukanDTO | null>(null);
  const [sep, setSep]             = useState<SepDTO | null>(null);
  const [primaryDx, setPrimaryDx] = useState<DxRef>({ kode: null, nama: null });
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [tick, setTick]           = useState(0);

  const refetch = useCallback(() => setTick((t) => t + 1), []);

  // Muat rujukan + SEP + diagnosa klinis. setState HANYA di callback async (hindari cascading render).
  useEffect(() => {
    if (!enabled) return;
    const ac = new AbortController();
    (async () => {
      try {
        const [k, dx] = await Promise.all([
          getKunjungan(kunjunganId, ac.signal),
          getDiagnosaUtama(kunjunganId, ac.signal).catch(() => ({ kode: null, nama: null })),
        ]);
        setRujukan(k.rujukan);
        setSep(k.sep);
        setPrimaryDx(dx);
        setGalatMuat(null);
      } catch (e) {
        if (!ac.signal.aborted) setGalatMuat(pesanGalat(e));
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    })();
    return () => ac.abort();
  }, [kunjunganId, enabled, tick]);

  // Melempar galat (pesan siap tampil) → dialog konfirmasi tetap terbuka & menampilkannya.
  const link = useCallback(async (payload: RujukanLinkPayload) => {
    const body: LinkRujukanInput = { ...payload, syncSep: true };
    try {
      await linkKunjunganRujukan(kunjunganId, body);
    } catch (e) {
      throw new Error(pesanGalat(e));
    }
    refetch(); // API client sudah emit recordBus "order" (header SEP / billing ikut segar)
  }, [kunjunganId, refetch]);

  return { loading, rujukan, sep, primaryDx, galatMuat, link, refetch };
}
