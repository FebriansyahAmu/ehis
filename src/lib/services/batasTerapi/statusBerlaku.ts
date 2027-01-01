import { keadaanResusitasi, type KeadaanResusitasi, type Perawatan } from "@/lib/batas-terapi/berlaku";
import { masihDirawat } from "@/lib/batas-terapi/izin";
import type { StatusResusitasi } from "@/lib/batas-terapi/status";
import { daftarDibatasi, type TerapiDibatasi } from "@/lib/batas-terapi/terapi";
import * as dal from "@/lib/dal/batasTerapi/batasTerapiDal";
import * as rawatDal from "@/lib/dal/intensif/rawatDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { RingkasResusitasiDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import { rangkaiRawat } from "@/lib/services/intensif/rawatIntensif";

export interface PerawatanPasien extends Perawatan {
  patientId: string;
}

export interface KunjunganDibuka {
  dibuka: dal.KunjunganDirawat;
  bisaDiubah: boolean;
  perawatan: PerawatanPasien;
}

export function pindahRuanganAt(
  mutasi: readonly { status?: string; selesaiAt: Date | null; dariRuanganId: string | null; keRuanganId: string }[],
): Date | null {
  const waktu = mutasi.flatMap(({ selesaiAt, dariRuanganId, keRuanganId }) => (selesaiAt && dariRuanganId !== keRuanganId ? [selesaiAt.getTime()] : []));
  return waktu.length > 0 ? new Date(Math.max(...waktu)) : null;
}

async function susunPerawatan(kunjungan: dal.KunjunganDirawat, tx?: Tx): Promise<PerawatanPasien> {
  const { kunjunganIds } = rangkaiRawat(kunjungan, await rawatDal.listAsalIgd([kunjungan.id], tx));
  return { kunjunganId: kunjungan.id, patientId: kunjungan.patientId, kunjunganIds, pindahAt: pindahRuanganAt(kunjungan.mutasi) };
}

export function pastikanDirawat({ bisaDiubah }: KunjunganDibuka): void {
  if (!bisaDiubah) throw Errors.forbiddenState("Status resusitasi dan pertemuan keluarga hanya bisa dicatat selama pasien dirawat");
}

export async function muatPerawatan(kunjunganId: string, tx?: Tx): Promise<KunjunganDibuka> {
  const dibuka = await dal.kunjungan(kunjunganId, tx);
  if (!dibuka) throw Errors.notFound("Kunjungan tidak ditemukan");
  const ranapId = dibuka.spriRiwayat[0]?.riKunjunganId;
  const ranap = ranapId ? await dal.kunjungan(ranapId, tx) : null;
  const lanjutan = ranap && await susunPerawatan(ranap, tx);
  const bisaDiubah = masihDirawat(dibuka, ranap?.status ?? null);
  return { dibuka, bisaDiubah, perawatan: lanjutan?.kunjunganIds.includes(kunjunganId) ? lanjutan : await susunPerawatan(dibuka, tx) };
}

const pada = ({ createdAt }: { createdAt: Date }): string => createdAt.toISOString();

export function keRingkas(
  { berlaku, tinjau, sebelumnya }: KeadaanResusitasi<Omit<dal.BarisRingkas, "kunjungan">>, { kunjunganIds }: Perawatan,
): RingkasResusitasiDTO {
  return {
    status: (berlaku?.status ?? null) as StatusResusitasi | null,
    tinjau,
    terapi: berlaku ? daftarDibatasi(berlaku.terapi as TerapiDibatasi).map(({ nama }) => nama) : [],
    pada: berlaku && pada(berlaku),
    dokter: berlaku?.dokter ?? null,
    sebelumnya: sebelumnya && {
      status: sebelumnya.status as StatusResusitasi,
      pada: pada(sebelumnya),
      perawatanIni: kunjunganIds.includes(sebelumnya.kunjunganId),
    },
  };
}

export type DaftarRingkas = typeof dal.daftarRingkas;

export async function ringkasBanyak(
  pasien: readonly PerawatanPasien[], daftarRingkas: DaftarRingkas = dal.daftarRingkas,
): Promise<RingkasResusitasiDTO[]> {
  const baris = pasien.length > 0 ? await daftarRingkas([...new Set(pasien.map((p) => p.patientId))]) : [];
  return pasien.map((p) => keRingkas(keadaanResusitasi(baris.filter((b) => b.kunjungan.patientId === p.patientId), p), p));
}

export async function ringkasResusitasi(kunjunganId: string, tx?: Tx, sampai?: Date): Promise<RingkasResusitasiDTO> {
  const { perawatan } = await muatPerawatan(kunjunganId, tx);
  const baris = await dal.daftarRingkas([perawatan.patientId], tx);
  const saatItu = sampai ? baris.filter(({ createdAt }) => createdAt <= sampai) : baris;
  return keRingkas(keadaanResusitasi(saatItu, perawatan), perawatan);
}
