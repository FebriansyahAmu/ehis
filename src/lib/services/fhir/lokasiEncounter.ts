import * as src from "@/lib/dal/fhir/encounterSourceDal";
import * as resourceMapDal from "@/lib/dal/fhir/resourceMapDal";
import { riwayatLokasi, type LokasiKini, type LokasiRawat } from "@/lib/fhir/links/lokasiRawat";

export interface LokasiEncounter {
  daftar: (LokasiRawat & { nama: string; ihsId: string | null })[];
  kurang: string | null;
  catatan: string | null;
}

const LANGKAH = "Jalankan Prerequisites langkah 3 (Registrasi Struktur Lokasi)";

export async function lokasiEncounter(env: string, kunjungan: LokasiKini & { id: string }): Promise<LokasiEncounter> {
  const riwayat = riwayatLokasi(kunjungan, await src.listPindahRuangan(kunjungan.id));
  if (riwayat.length === 0) return { daftar: [], kurang: "Kunjungan tanpa ruangan (Location)", catatan: null };

  const ids = [...new Set(riwayat.map((l) => l.ruanganId))];
  const [ruangan, peta] = await Promise.all([src.listRuangan(ids), resourceMapDal.findManyByLocal(env, "Location", ids)]);
  const nama = new Map(ruangan.map((r) => [r.id, r.nama]));
  const ihs = new Map(peta.map((m) => [m.localId, m.ihsId]));
  const daftar = riwayat.map((l) => ({ ...l, nama: nama.get(l.ruanganId) ?? "Ruangan", ihsId: ihs.get(l.ruanganId) ?? null }));

  const terakhir = daftar[daftar.length - 1];
  const lewat = [...new Set(daftar.slice(0, -1).filter((l) => !l.ihsId && l.ruanganId !== terakhir.ruanganId).map((l) => l.nama))];
  return {
    daftar: daftar.filter((l) => l.ihsId || l === terakhir),
    kurang: terakhir.ihsId ? null : `Ruangan belum terpetakan ke Location: ${terakhir.nama}. ${LANGKAH}`,
    catatan: lewat.length > 0 ? `Ruangan sebelumnya belum terpetakan, jadi tidak ikut dikirim: ${lewat.join(", ")}. ${LANGKAH}` : null,
  };
}
