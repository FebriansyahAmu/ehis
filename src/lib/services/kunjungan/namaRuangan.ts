import { listNamaRuangan } from "@/lib/dal/riwayatPasien/riwayatPasienDal";

export async function muatNamaRuangan(ids: readonly (string | null)[]): Promise<(id: string | null) => string | null> {
  const unik = [...new Set(ids.filter((id) => id !== null))];
  const nama = new Map((unik.length > 0 ? await listNamaRuangan(unik) : []).map((r) => [r.id, r.nama]));
  return (id) => (id && nama.get(id)) || null;
}
