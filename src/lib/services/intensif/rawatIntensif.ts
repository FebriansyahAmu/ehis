import type { listAsalIgd } from "@/lib/dal/intensif/rawatDal";
import { sambungAdmisi, type Perpindahan, type RiwayatRawat } from "@/lib/intensif/masuk";
import { terputus } from "@/lib/services/segmenRawat";

interface Kunjungan {
  id: string;
  dilayaniAt: Date | null;
  waktuKunjungan: Date;
  mutasi: readonly Perpindahan[];
}

export type AsalIgd = Awaited<ReturnType<typeof listAsalIgd>>;

export interface RangkaianRawat {
  kunjunganIds: string[];
  rawat: RiwayatRawat;
  igd: AsalIgd[number]["igd"] | null;
}

const riwayatRawat = ({ dilayaniAt, waktuKunjungan, mutasi }: Kunjungan): RiwayatRawat => ({ mulaiAt: dilayaniAt ?? waktuKunjungan, pindah: mutasi });

export function rangkaiRawat(kunjungan: Kunjungan & { kelas: string | null }, asalIgd: AsalIgd): RangkaianRawat {
  const igd = asalIgd.find(({ ranapId }) => ranapId === kunjungan.id)?.igd;
  const milik = riwayatRawat(kunjungan);
  if (!igd || terputus(igd.akhirRawat, kunjungan.waktuKunjungan)) return { kunjunganIds: [kunjungan.id], rawat: milik, igd: null };
  return { kunjunganIds: [kunjungan.id, igd.id], rawat: sambungAdmisi(riwayatRawat(igd), { ...milik, kelas: kunjungan.kelas }), igd };
}
