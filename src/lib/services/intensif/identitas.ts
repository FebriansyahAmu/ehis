import { labelUsia } from "@/lib/pasien/usia";
import type { IdentitasIntensifDTO } from "@/lib/schemas/intensif/papan";
import { rsDayKey } from "@/lib/time/rsTime";

interface Kunjungan {
  id: string;
  dpjpId: string | null;
  pasien: { nama: string; noRm: string; gender: "L" | "P"; tanggalLahir: Date | null };
}

export const susunIdentitas = ({ id, dpjpId, pasien }: Kunjungan, namaDpjp: (id: string | null) => string | null, kini: Date): IdentitasIntensifDTO => ({
  kunjunganId: id,
  nama: pasien.nama,
  noRm: pasien.noRm,
  gender: pasien.gender,
  usia: labelUsia(pasien.tanggalLahir?.toISOString(), rsDayKey(kini)),
  dpjpNama: namaDpjp(dpjpId),
});
