import { permintaanTertunda } from "./kirimSekali";

export type StatusPengiriman = "siap" | "mengirim" | "belum-pasti";

type Penerima = (terkirim: unknown) => void;

const berjalan = new Set<string>();
const pendengar = new Set<() => void>();
const penerima = new Map<string, Penerima>();

const kabari = (): void => pendengar.forEach((beritahu) => beritahu());

export function statusPengiriman(kunci: string): StatusPengiriman {
  if (berjalan.has(kunci)) return "mengirim";
  return permintaanTertunda(kunci) ? "belum-pasti" : "siap";
}

export function pantauPengiriman(beritahu: () => void): () => void {
  pendengar.add(beritahu);
  return () => pendengar.delete(beritahu);
}

export async function selamaMengirim<T>(kunci: string, kirim: () => Promise<T>): Promise<T> {
  berjalan.add(kunci);
  kabari();
  try {
    return await kirim();
  } finally {
    berjalan.delete(kunci);
    kabari();
  }
}

export function terimaKiriman(kunci: string, terima: Penerima): () => void {
  penerima.set(kunci, terima);
  return () => {
    if (penerima.get(kunci) === terima) penerima.delete(kunci);
  };
}

export function umumkanTerkirim(kunci: string, terkirim: unknown): boolean {
  const terima = penerima.get(kunci);
  terima?.(terkirim);
  return terima !== undefined;
}
