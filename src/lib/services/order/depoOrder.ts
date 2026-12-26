import * as ruanganDal from "@/lib/dal/ruanganDal";
import { Errors } from "@/lib/errors/appError";

export async function depoOrder(kode: string): Promise<{ depoKode: string; depoNama: string }> {
  const depo = await ruanganDal.findLokasiAktif(kode, "Farmasi");
  if (!depo) throw Errors.validation("Depo farmasi ini tidak ada atau sedang tidak aktif. Pilih depo lain, lalu kirim lagi");
  return { depoKode: depo.kode, depoNama: depo.nama };
}
