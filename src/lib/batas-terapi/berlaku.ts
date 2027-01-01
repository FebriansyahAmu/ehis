import { tanpaResusitasi, type StatusResusitasi } from "./status";

export const AKSI = ["Tetapkan", "Tinjau", "Cabut", "Lama"] as const;
export type Aksi = (typeof AKSI)[number];

export type AlasanTinjau = "PindahUnit" | "PindahRuangan";

export const TULIS_TINJAU: Record<AlasanTinjau, string> = {
  PindahUnit: "Ditetapkan di unit sebelumnya. Tetap berlaku sampai dokter di sini meninjaunya.",
  PindahRuangan: "Pasien pindah ruangan sesudah keputusan ini. Tetap berlaku sampai dokter di sini meninjaunya.",
};

export interface BarisKeputusan {
  kunjunganId: string;
  aksi: string;
  status: string;
  createdAt: Date;
}

export interface Perawatan {
  kunjunganId: string;
  kunjunganIds: readonly string[];
  pindahAt: Date | null;
}

export interface KeadaanResusitasi<T> {
  berlaku: T | null;
  tinjau: AlasanTinjau | null;
  sebelumnya: T | null;
}

const terbaruDahulu = (a: BarisKeputusan, b: BarisKeputusan): number => b.createdAt.getTime() - a.createdAt.getTime();

const dibatasi = ({ status }: BarisKeputusan): boolean => tanpaResusitasi(status as StatusResusitasi);

function alasanTinjau(berlaku: BarisKeputusan, { kunjunganId, pindahAt }: Perawatan): AlasanTinjau | null {
  if (!dibatasi(berlaku)) return null;
  if (berlaku.kunjunganId !== kunjunganId) return "PindahUnit";
  return pindahAt && pindahAt > berlaku.createdAt ? "PindahRuangan" : null;
}

export function penetapanAsal<T extends { id: string; aksi: string }>(terbaruDahulu: readonly T[], berlaku: T): T {
  const mulai = terbaruDahulu.findIndex(({ id }) => id === berlaku.id);
  return terbaruDahulu.slice(mulai).find(({ aksi }) => aksi === "Tetapkan") ?? berlaku;
}

export function keadaanResusitasi<T extends BarisKeputusan>(baris: readonly T[], perawatan: Perawatan): KeadaanResusitasi<T> {
  const urut = baris.toSorted(terbaruDahulu);
  const berlaku = urut.find(({ aksi, kunjunganId }) => aksi !== "Lama" && perawatan.kunjunganIds.includes(kunjunganId));
  if (berlaku) return { berlaku, tinjau: alasanTinjau(berlaku, perawatan), sebelumnya: null };
  const [terakhir] = urut;
  return { berlaku: null, tinjau: null, sebelumnya: terakhir && dibatasi(terakhir) ? terakhir : null };
}
