import { listNamaDokter } from "@/lib/dal/riwayatPasien/riwayatPasienDal";
import { namaTampilPegawai } from "@/lib/services/actorName";

export async function muatNamaDpjp(ids: readonly (string | null)[]): Promise<(id: string | null) => string | null> {
  const unik = [...new Set(ids.filter((id) => id !== null))];
  const dokter = unik.length > 0 ? await listNamaDokter(unik) : [];
  const nama = new Map(dokter.map((d) => [d.id, namaTampilPegawai(d.pegawai)]));
  return (id) => (id && nama.get(id)) || null;
}
