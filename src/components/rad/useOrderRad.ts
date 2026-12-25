import { useCallback } from "react";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { ApiError } from "@/lib/api/client";
import { getKontras } from "@/lib/api/rad/kontras";
import { getRadAkuisisi } from "@/lib/api/rad/radAkuisisi";
import { getRadOrder } from "@/lib/api/rad/radOrder";
import { getRadResult } from "@/lib/api/rad/radResult";
import { samaIsi } from "@/lib/draf/gabungIsian";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { DetailRad } from "./detail/radDetail";
import { toRadItem } from "./landing/radLanding";

interface DataOrder {
  detail: DetailRad | null;
}

const INGATAN_ORDER = makeIngatan<DataOrder>({ maks: 8 });

const berstatus = (e: unknown, status: number): boolean => e instanceof ApiError && e.status === status;

async function bilaBoleh<T>(janji: Promise<T | null>): Promise<{ isi: T | null; tertutup: boolean }> {
  try {
    return { isi: await janji, tertutup: false };
  } catch (e) {
    if (berstatus(e, 403)) return { isi: null, tertutup: true };
    throw e;
  }
}

async function ambilDetail(id: string, signal: AbortSignal): Promise<DetailRad | null> {
  try {
    const [order, hasil, akuisisi, kontras] = await Promise.all([
      getRadOrder(id, signal),
      bilaBoleh(getRadResult(id, signal)),
      bilaBoleh(getRadAkuisisi(id, signal)),
      getKontras(id, signal).catch(() => "galat" as const),
    ]);
    return { order, item: toRadItem(order), hasil: hasil.isi, hasilTertutup: hasil.tertutup, akuisisi: akuisisi.isi, kontras };
  } catch (e) {
    if (berstatus(e, 404)) return null;
    throw e;
  }
}

export function useOrderRad(id: string) {
  const ambil = useCallback(async (signal: AbortSignal, lama: DataOrder | null): Promise<DataOrder> => {
    const baru = { detail: await ambilDetail(id, signal) };
    return lama && samaIsi(lama, baru) ? lama : baru;
  }, [id]);

  const { terkini, ganti, muat, ...muatan } = useMuatIngat(INGATAN_ORDER, id, ambil);

  const pasang = useCallback((ubahan: Partial<DetailRad>) => {
    const detail = terkini.current?.detail;
    if (detail && ganti({ detail: { ...detail, ...ubahan } })) void muat();
  }, [terkini, ganti, muat]);

  return { ...muatan, muat, pasang };
}
