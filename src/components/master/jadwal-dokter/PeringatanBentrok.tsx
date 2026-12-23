import { Catatan } from "@/components/antrean/shared/antreanUi";
import { bentrokPoliLain, periksaSesi, slotDari, type IsianSesi } from "@/lib/master/jadwalDokter/isianSesi";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";

export function PeringatanBentrok({
  semua,
  dokterId,
  jadwalId,
  isian,
}: {
  semua: readonly JadwalDokterDTO[];
  dokterId: string | null;
  jadwalId?: string;
  isian: IsianSesi;
}) {
  if (dokterId === null || Object.keys(periksaSesi(isian)).length > 0) return null;
  const pesan = bentrokPoliLain(semua, { dokterId, jadwalId }, slotDari(isian));
  return pesan && <Catatan nada="amber">{pesan} Periksa lagi jamnya sebelum menyimpan.</Catatan>;
}
