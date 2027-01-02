import * as bedAllocationDal from "@/lib/dal/bedAllocationDal";
import type { BedDitahan } from "@/lib/dal/bedAllocationDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { belumDiadmisi, type AreaRawat } from "@/lib/kunjungan/areaRawat";
import { menungguRanap } from "@/lib/kunjungan/menungguRanap";
import { bedAllocationService } from "@/lib/services/bedAllocationService";

const RAWAT_INAP = "Rawat_Inap";

interface KunjunganSelesai {
  id: string;
  unit: string;
  areaRawat: AreaRawat;
}

export const lepasSesudahSelesai = (kunjungan: KunjunganSelesai, disposisi: string | null, tx: Tx, alokasi = bedAllocationService) =>
  disposisi === RAWAT_INAP && belumDiadmisi(kunjungan) ? alokasi.lepasPesanan(kunjungan.id, tx) : alokasi.release(kunjungan.id, tx);

export async function bedUntukAdmisi(
  { patientId, unit, ruanganId, bedId }: { patientId: string; unit: string; ruanganId?: string; bedId?: string }, tx: Tx,
): Promise<BedDitahan | null> {
  if (unit !== "RawatInap") return null;
  const [ditahan = null] = await bedAllocationDal.listDitahanPasien([patientId], tx);
  if (!ditahan || (ditahan.bedId === bedId && ditahan.ruanganId === ruanganId)) return ditahan;
  const pesan = `Pasien sudah menempati ${ditahan.ruanganNama} bed ${ditahan.bedKode} sejak dari IGD. Daftarkan lewat SPRI-nya, bed itu terpilih sendiri. Bila pasien akan pindah, catat pindahnya sesudah terdaftar.`;
  throw Errors.validation(pesan, { fields: { bedId: pesan } });
}

export async function pindahkanBedDitahan(ditahan: BedDitahan, ranapId: string, tx: Tx, alokasi = bedAllocationService): Promise<void> {
  if ((await alokasi.releaseOccupied(ditahan.kunjunganId, tx)) === 0) throw Errors.conflict("Bed pasien baru saja berubah. Muat ulang, lalu daftarkan lagi.");
  await alokasi.occupy(ditahan.bedId, ranapId, tx);
}

export async function kembalikanBedAsal(ranapId: string, asalId: string | undefined, tx: Tx): Promise<void> {
  const ditempati = await bedAllocationService.findOccupied(ranapId, tx);
  await bedAllocationService.release(ranapId, tx);
  const asal = ditempati && asalId ? await kunjunganDal.findById(asalId, tx) : null;
  const masihDirawat = asal && (asal.status === "InService" || menungguRanap(asal));
  const masihDitahan = asal && masihDirawat && belumDiadmisi(asal) && asal.bedId === ditempati?.bedId;
  if (asal && ditempati && masihDitahan) await bedAllocationService.occupy(ditempati.bedId, asal.id, tx);
}
