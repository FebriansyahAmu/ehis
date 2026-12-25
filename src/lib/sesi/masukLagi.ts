import { useSyncExternalStore } from "react";

const penunggu = new Set<() => void>();
const pendengar = new Set<() => void>();
let perlu = false;
let penjawab = 0;

function ubah(baru: boolean): void {
  if (perlu === baru) return;
  perlu = baru;
  pendengar.forEach((beritahu) => beritahu());
}

export const menungguMasuk = (): boolean => perlu;

export function mintaMasukLagi(signal?: AbortSignal): Promise<boolean> {
  if (penjawab === 0) return Promise.resolve(false);
  ubah(true);
  return new Promise((selesai, gagal) => {
    const lanjut = () => {
      signal?.removeEventListener("abort", batal);
      selesai(true);
    };
    const batal = () => {
      penunggu.delete(lanjut);
      gagal(signal?.reason);
    };
    if (signal?.aborted) return batal();
    signal?.addEventListener("abort", batal, { once: true });
    penunggu.add(lanjut);
  });
}

export function sudahMasukLagi(): void {
  ubah(false);
  const semua = [...penunggu];
  penunggu.clear();
  semua.forEach((lanjut) => lanjut());
}

export function siapMenjawab(): () => void {
  penjawab += 1;
  return () => {
    penjawab -= 1;
  };
}

function langganan(beritahu: () => void): () => void {
  pendengar.add(beritahu);
  return () => pendengar.delete(beritahu);
}

export const usePerluMasukLagi = (): boolean => useSyncExternalStore(langganan, menungguMasuk, () => false);
