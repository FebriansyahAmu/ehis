import { keadaanAkses } from "@/lib/akses/hakAkses";
import * as aksesDal from "@/lib/dal/audit/aksesRekamMedisDal";
import { AWALAN_TULIS } from "@/lib/schemas/audit/aksesRekamMedis";
import type { AksesPasienDTO } from "@/lib/schemas/akses/akses";
import type { KunjunganBerhak } from "@/lib/services/clinicalScope";

const tanpaAwalan = (domain: string): string => domain.slice(AWALAN_TULIS.length);

export async function aksesKunjungan({ kunjungan, akses }: KunjunganBerhak): Promise<AksesPasienDTO> {
  const susulan = await aksesDal.daftarSusulan(kunjungan.id);
  return {
    kunjunganId: kunjungan.id,
    area: kunjungan.areaRawat,
    keadaan: keadaanAkses(akses),
    sampai: akses.hak?.sampai?.toISOString() ?? null,
    bisaDarurat: akses.dirawat,
    susulan: susulan.map(({ nama_lengkap, domains, last_at }) => ({
      nama: nama_lengkap ?? "Petugas",
      bagian: domains.filter((d) => d.startsWith(AWALAN_TULIS)).map(tanpaAwalan),
      pada: last_at.toISOString(),
    })),
  };
}
