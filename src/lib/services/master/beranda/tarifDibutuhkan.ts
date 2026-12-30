import type { TarifDibutuhkan } from "@/lib/dal/master/beranda/kesiapanDal";
import { kelasKhusus } from "@/lib/ruangan/jenisRuangan";
import { urutanTarif, type JenisLayanan } from "@/lib/services/tarif/kunciTarif";

interface Ruang {
  tipe: string;
  kelas: string | null;
}

function kunjunganDi({ tipe, kelas }: Ruang): { unit: string; kelas: string | null } | null {
  if (tipe === "Rawat_Jalan") return { unit: "RawatJalan", kelas: null };
  if (tipe === "IGD") return { unit: "IGD", kelas: null };
  if (tipe === "Rawat_Inap") return kelas ? { unit: "RawatInap", kelas } : null;
  return kelasKhusus(tipe) ? { unit: "RawatInap", kelas: tipe } : null;
}

export function tarifDibutuhkan(ruang: readonly Ruang[]): TarifDibutuhkan {
  const kunjungan = ruang.map(kunjunganDi).filter((k) => k !== null);
  const kunci = (jenis: JenisLayanan) =>
    kunjungan.map((k) => urutanTarif({ ...k, kelasHak: null, penjaminTipe: "Umum" }, jenis).map(({ jenisRuangan }) => jenisRuangan));
  return { tindakan: kunci("tindakan"), penunjang: kunci("penunjang") };
}
