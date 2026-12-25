import { useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useDaftarHalaman } from "@/hooks/useDaftarHalaman";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { gantiParamUrl } from "@/hooks/useParamUrl";
import { useSegarSaatTerlihat } from "@/hooks/useSegarSaatTerlihat";
import { getRingkasanTagihan, type RingkasanTagihanDTO } from "@/lib/api/billing/cariTagihan";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import {
  LAYAR_AWAL, SEMUA, dariUrl, keSaringanServer, keUrl, kunciSaringan, layarDariTautan, type LayarTagihan, type SaringanLayar,
} from "./saringanLayar";
import { sumberTagihan, type DaftarTagihan } from "./sumberTagihan";
import { useKataTagihan } from "./useKataTagihan";

const KUNCI = "tagihan";

interface RingkasanDimuat {
  kunci: string;
  angka: RingkasanTagihanDTO;
}

const ingatanLayar = makeIngatan<LayarTagihan>({ maks: 1 });
const ingatanDaftar = makeIngatan<DaftarTagihan>({ maks: 1 });
const ingatanRingkasan = makeIngatan<RingkasanDimuat>({ maks: 1 });

export function useDaftarTagihan() {
  const alamat = useSearchParams();
  const [{ saringan, kata }, setLayar] = useNilaiIngat(
    ingatanLayar, KUNCI, LAYAR_AWAL, layarDariTautan(dariUrl(Object.fromEntries(alamat)), ingatanLayar.ambil(KUNCI)),
  );
  const { q, cariSekarang, kurang } = useKataTagihan(kata);
  const { status, unit, penjamin, kelas, periode, dari, sampai } = saringan;

  useEffect(() => gantiParamUrl(keUrl(saringan)), [saringan, alamat]);

  const tanpaStatus = useMemo<SaringanLayar>(
    () => ({ status: SEMUA, unit, penjamin, kelas, periode, dari, sampai }),
    [unit, penjamin, kelas, periode, dari, sampai],
  );
  const sumber = useMemo(() => {
    const dicari = { ...tanpaStatus, status };
    return sumberTagihan(kunciSaringan(dicari, q), () => keSaringanServer(dicari, q, new Date()));
  }, [tanpaStatus, status, q]);
  const kunciRingkasan = kunciSaringan(tanpaStatus, q);
  const ambilRingkasan = useCallback(
    async (signal: AbortSignal): Promise<RingkasanDimuat> => ({
      kunci: kunciSaringan(tanpaStatus, q),
      angka: await getRingkasanTagihan(keSaringanServer(tanpaStatus, q, new Date()), signal),
    }),
    [tanpaStatus, q],
  );

  const { terkini, muat, ...muatan } = useDaftarHalaman(ingatanDaftar, KUNCI, sumber);
  const { data: dihitung, galat: galatRingkasan, memuat: menghitung, muat: muatRingkasan } = useMuatIngat(ingatanRingkasan, KUNCI, ambilRingkasan);
  const ringkasan = dihitung?.kunci === kunciRingkasan ? dihitung.angka : null;

  const muatSemua = useCallback(() => void Promise.all([muat(), muatRingkasan()]), [muat, muatRingkasan]);
  useSegarSaatTerlihat(terkini, muatSemua);

  return {
    ...muatan,
    kata,
    ubahKata: (baru: string) => setLayar((lama) => ({ ...lama, kata: baru })),
    q,
    cariSekarang,
    kurang,
    saringan,
    ubah: (patch: Partial<SaringanLayar>) => setLayar((lama) => ({ ...lama, saringan: { ...lama.saringan, ...patch } })),
    hapusSaringan: () => setLayar(LAYAR_AWAL),
    ringkasan,
    galatRingkasan: ringkasan || menghitung ? null : galatRingkasan,
    muatRingkasan,
    muatSemua,
  };
}

export type DaftarTagihanDimuat = ReturnType<typeof useDaftarTagihan>;
